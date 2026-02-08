// src/risk/strategyDrawdownBreaker.ts
import fs from "fs";
import path from "path";
import { killStrategy, isStrategyKilled, unkillStrategy } from "./riskStore";
import { pushAlert } from "../alerts/alertsStore";
import { emergencyFlattenStrategy } from "../trading/emergencyFlatten";

export type StrategyDrawdownConfig = {
  perStrategyMaxLoss: number;      // kill when pnl <= -X
  autoFlattenOnKill: boolean;      // when killed by breaker, auto-flatten that strategy
};

export type StrategyDrawdownState = {
  version: 1;
  dayKeyIST: string;
  config: StrategyDrawdownConfig;
  perStrategyPnl: Record<string, number>;
  killedByBreaker: Record<string, { killedAt: string; reason: string; autoFlatten?: any }>;
  updatedAt: string;
};

const DEFAULT_CONFIG: StrategyDrawdownConfig = {
  perStrategyMaxLoss: 2500,
  autoFlattenOnKill: true,
};

const DEFAULT_STATE: StrategyDrawdownState = {
  version: 1,
  dayKeyIST: dayKeyIST(new Date()),
  config: { ...DEFAULT_CONFIG },
  perStrategyPnl: {},
  killedByBreaker: {},
  updatedAt: new Date().toISOString(),
};

let STATE: StrategyDrawdownState = { ...DEFAULT_STATE };

function filePath() {
  const p = process.env.STRATEGY_BREAKER_FILE || "data/strategy_breaker.json";
  return path.isAbsolute(p) ? p : path.join(process.cwd(), p);
}

function ensureDir(fp: string) {
  fs.mkdirSync(path.dirname(fp), { recursive: true });
}

function atomicWrite(fp: string, obj: any) {
  ensureDir(fp);
  const tmp = fp + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(obj, null, 2), "utf8");
  fs.renameSync(tmp, fp);
}

function safeNum(x: any): number {
  const n = Number(x);
  return Number.isFinite(n) ? n : 0;
}

function safeBool(x: any): boolean {
  if (typeof x === "boolean") return x;
  if (typeof x === "string") return x.toLowerCase() === "true";
  return false;
}

function dayKeyIST(d: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(d);

  const y = parts.find((p) => p.type === "year")?.value ?? "1970";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  const da = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${y}-${m}-${da}`;
}

function persist() {
  STATE.updatedAt = new Date().toISOString();
  atomicWrite(filePath(), STATE);
}

export function initStrategyDrawdownBreaker() {
  const fp = filePath();
  if (!fs.existsSync(fp)) return;

  try {
    const raw = fs.readFileSync(fp, "utf8");
    const parsed = JSON.parse(raw);

    if (parsed?.version === 1 && parsed?.dayKeyIST) {
      STATE = {
        version: 1,
        dayKeyIST: String(parsed.dayKeyIST),
        config: {
          perStrategyMaxLoss: safeNum(parsed?.config?.perStrategyMaxLoss ?? DEFAULT_CONFIG.perStrategyMaxLoss),
          autoFlattenOnKill: safeBool(parsed?.config?.autoFlattenOnKill ?? DEFAULT_CONFIG.autoFlattenOnKill),
        },
        perStrategyPnl: typeof parsed.perStrategyPnl === "object" && parsed.perStrategyPnl ? parsed.perStrategyPnl : {},
        killedByBreaker:
          typeof parsed.killedByBreaker === "object" && parsed.killedByBreaker ? parsed.killedByBreaker : {},
        updatedAt: String(parsed.updatedAt ?? new Date().toISOString()),
      };
    }
  } catch {
    // keep defaults
  }
}

function rollIfNewDay(now: Date) {
  const dk = dayKeyIST(now);
  if (STATE.dayKeyIST !== dk) {
    STATE = {
      version: 1,
      dayKeyIST: dk,
      config: { ...STATE.config },
      perStrategyPnl: {},
      killedByBreaker: {},
      updatedAt: new Date().toISOString(),
    };
    persist();
  }
}

export function getStrategyDrawdownState(): StrategyDrawdownState {
  return JSON.parse(JSON.stringify(STATE));
}

export function setStrategyDrawdownConfig(patch: Partial<StrategyDrawdownConfig>) {
  if (patch.perStrategyMaxLoss != null) {
    STATE.config.perStrategyMaxLoss = safeNum(patch.perStrategyMaxLoss);
  }
  if (patch.autoFlattenOnKill != null) {
    STATE.config.autoFlattenOnKill = !!patch.autoFlattenOnKill;
  }
  persist();
  return getStrategyDrawdownState();
}

export function resetTodayStrategyDrawdown() {
  STATE.perStrategyPnl = {};
  STATE.killedByBreaker = {};
  persist();
  return getStrategyDrawdownState();
}

export function resetStrategyToday(strategyId: string) {
  delete STATE.perStrategyPnl[strategyId];
  delete STATE.killedByBreaker[strategyId];
  persist();
  return getStrategyDrawdownState();
}

/**
 * Call this on every realized LIVE trade.
 * If per-strategy pnl <= -limit => kill strategy and (optionally) auto-flatten it.
 */
export function onRealizedPnl(args: { strategyId: string; pnl: number; ts?: string }) {
  const ts = args.ts ?? new Date().toISOString();
  const now = new Date(ts);
  rollIfNewDay(now);

  const sid = String(args.strategyId || "").trim();
  if (!sid) return;

  const pnl = safeNum(args.pnl);
  const cur = safeNum(STATE.perStrategyPnl[sid] ?? 0);
  const next = cur + pnl;

  STATE.perStrategyPnl[sid] = next;

  const limit = safeNum(STATE.config.perStrategyMaxLoss);
  const shouldKill = limit > 0 && next <= -Math.abs(limit);

  // only once
  if (shouldKill && !STATE.killedByBreaker[sid]) {
    const reason = `STRATEGY_DRAWDOWN_BREAKER: pnl=${next.toFixed(2)} <= -${Math.abs(limit)}`;

    if (!isStrategyKilled(sid)) {
      try {
        killStrategy(sid, reason);
      } catch {}
    }

    // ✅ auto-flatten best-effort (non-blocking)
    let autoFlatten: any = undefined;
    if (STATE.config.autoFlattenOnKill) {
      try {
        // DO NOT await in a way that could break trade recording – but calling sync/await is fine here
        // because we wrap in try/catch and it only queues orders.
        emergencyFlattenStrategy({ strategyId: sid, reason });
        autoFlatten = { queued: true };
      } catch (e: any) {
        autoFlatten = { queued: false, error: e?.message ?? "AUTO_FLATTEN_FAILED" };
      }
    }

    STATE.killedByBreaker[sid] = { killedAt: ts, reason, autoFlatten };

    try {
      pushAlert({
        level: "ERROR",
        code: "STRATEGY_DRAWDOWN_KILLED",
        message: `Strategy ${sid} auto-killed by drawdown breaker`,
        meta: { strategyId: sid, pnl: next, limit: Math.abs(limit), reason, autoFlatten },
        ts,
      } as any);
    } catch {}
  }

  persist();
}

export function breakerUnkillStrategy(strategyId: string) {
  const sid = String(strategyId || "").trim();
  if (!sid) return getStrategyDrawdownState();

  try {
    unkillStrategy(sid);
  } catch {}

  delete STATE.killedByBreaker[sid];
  persist();
  return getStrategyDrawdownState();
}
