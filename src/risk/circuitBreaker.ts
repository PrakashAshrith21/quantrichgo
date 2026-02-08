// src/risk/circuitBreaker.ts
import fs from "fs";
import path from "path";
import { enableKillSwitch } from "./killSwitch";

type CircuitBreakerConfig = {
  dailyMaxLoss: number;        // positive number (e.g., 5000 means -5000 triggers)
  perStrategyMaxLoss: number;  // positive number
};

type CircuitBreakerState = {
  version: 1;
  dayKeyIST: string; // YYYY-MM-DD (IST)
  config: CircuitBreakerConfig;

  // Running totals for the current IST day
  totalPnl: number;
  perStrategyPnl: Record<string, number>;

  // Lock status
  locked: boolean;
  lockedAt?: string;
  lockReason?: string;

  updatedAt: string;
};

const DEFAULT: CircuitBreakerState = {
  version: 1,
  dayKeyIST: "1970-01-01",
  config: {
    dailyMaxLoss: Number(process.env.DAILY_MAX_LOSS ?? 0) || 0,
    perStrategyMaxLoss: Number(process.env.STRATEGY_MAX_LOSS ?? 0) || 0,
  },
  totalPnl: 0,
  perStrategyPnl: {},
  locked: false,
  updatedAt: new Date().toISOString(),
};

let STATE: CircuitBreakerState = { ...DEFAULT };

function safeNum(x: any): number {
  const n = Number(x);
  return Number.isFinite(n) ? n : 0;
}

function filePath() {
  const p = process.env.CIRCUIT_BREAKER_FILE || "data/circuit_breaker.json";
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

function nowIso() {
  return new Date().toISOString();
}

// YYYY-MM-DD in Asia/Kolkata
export function dayKeyIST(ts = new Date()): string {
  const dtf = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  // en-CA gives YYYY-MM-DD
  return dtf.format(ts);
}

function persist() {
  STATE.updatedAt = nowIso();
  try {
    atomicWrite(filePath(), STATE);
  } catch {
    // best-effort; never crash trading loop
  }
}

export function initCircuitBreaker() {
  const fp = filePath();
  try {
    if (fs.existsSync(fp)) {
      const raw = fs.readFileSync(fp, "utf8");
      const parsed = JSON.parse(raw);

      if (parsed?.version === 1) {
        STATE = {
          ...DEFAULT,
          ...parsed,
          config: {
            dailyMaxLoss: safeNum(parsed?.config?.dailyMaxLoss),
            perStrategyMaxLoss: safeNum(parsed?.config?.perStrategyMaxLoss),
          },
          totalPnl: safeNum(parsed?.totalPnl),
          perStrategyPnl: typeof parsed?.perStrategyPnl === "object" && parsed?.perStrategyPnl ? parsed.perStrategyPnl : {},
          locked: Boolean(parsed?.locked),
          lockedAt: parsed?.lockedAt ? String(parsed.lockedAt) : undefined,
          lockReason: parsed?.lockReason ? String(parsed.lockReason) : undefined,
          updatedAt: parsed?.updatedAt ? String(parsed.updatedAt) : nowIso(),
        };
      }
    }
  } catch {
    // If corrupted, default state (NOT locked) to avoid bricking.
    STATE = { ...DEFAULT };
  }

  // Roll day on boot
  rollDayIfNeeded();
}

export function getCircuitBreakerState() {
  rollDayIfNeeded();
  return { ...STATE, perStrategyPnl: { ...STATE.perStrategyPnl } };
}

export function configureCircuitBreaker(cfg: Partial<CircuitBreakerConfig>) {
  const dailyMaxLoss = cfg.dailyMaxLoss != null ? Math.max(0, safeNum(cfg.dailyMaxLoss)) : STATE.config.dailyMaxLoss;
  const perStrategyMaxLoss =
    cfg.perStrategyMaxLoss != null ? Math.max(0, safeNum(cfg.perStrategyMaxLoss)) : STATE.config.perStrategyMaxLoss;

  STATE.config = { dailyMaxLoss, perStrategyMaxLoss };
  persist();
  return getCircuitBreakerState();
}

export function resetCircuitBreakerToday() {
  const dk = dayKeyIST(new Date());
  STATE.dayKeyIST = dk;
  STATE.totalPnl = 0;
  STATE.perStrategyPnl = {};
  STATE.locked = false;
  STATE.lockedAt = undefined;
  STATE.lockReason = undefined;
  persist();
  return getCircuitBreakerState();
}

function rollDayIfNeeded() {
  const dk = dayKeyIST(new Date());
  if (STATE.dayKeyIST !== dk) {
    // new IST day => reset running totals
    STATE.dayKeyIST = dk;
    STATE.totalPnl = 0;
    STATE.perStrategyPnl = {};
    STATE.locked = false;
    STATE.lockedAt = undefined;
    STATE.lockReason = undefined;
    persist();
  }
}

function lock(reason: string) {
  if (STATE.locked) return;

  STATE.locked = true;
  STATE.lockedAt = nowIso();
  STATE.lockReason = reason;
  persist();

  // ✅ auto-enable kill switch (fail-closed)
  try {
    enableKillSwitch({ reason: `CIRCUIT_BREAKER: ${reason}`, enabledBy: "SYSTEM" });
  } catch {
    // ignore; breaker state still locked
  }
}

/**
 * Record realized PnL events (after a trade is CLOSED).
 * Positive pnl increases total; negative pnl decreases.
 */
export function recordRealizedPnl(args: { strategyId: string; pnl: number; ts?: string }) {
  rollDayIfNeeded();

  const pnl = safeNum(args.pnl);
  if (!Number.isFinite(pnl) || pnl === 0) return;

  const sid = String(args.strategyId || "UNKNOWN");
  STATE.totalPnl = safeNum(STATE.totalPnl) + pnl;
  STATE.perStrategyPnl[sid] = safeNum(STATE.perStrategyPnl[sid]) + pnl;

  persist();

  // Check thresholds (only if configured > 0)
  const dailyMaxLoss = safeNum(STATE.config.dailyMaxLoss);
  const perStratMaxLoss = safeNum(STATE.config.perStrategyMaxLoss);

  // loss means pnl is negative; breach when pnl <= -limit
  if (dailyMaxLoss > 0 && STATE.totalPnl <= -dailyMaxLoss) {
    lock(`Daily max loss breached. totalPnl=${STATE.totalPnl} <= -${dailyMaxLoss}`);
    return;
  }

  if (perStratMaxLoss > 0 && STATE.perStrategyPnl[sid] <= -perStratMaxLoss) {
    lock(`Strategy max loss breached. strategy=${sid} pnl=${STATE.perStrategyPnl[sid]} <= -${perStratMaxLoss}`);
    return;
  }
}

export function isCircuitBreakerLocked(): boolean {
  rollDayIfNeeded();
  return !!STATE.locked;
}

export function assertCircuitBreakerAllowed() {
  rollDayIfNeeded();
  if (STATE.locked) {
    const err: any = new Error(STATE.lockReason || "Circuit breaker locked");
    err.statusCode = 423; // Locked
    err.meta = getCircuitBreakerState();
    throw err;
  }
}
