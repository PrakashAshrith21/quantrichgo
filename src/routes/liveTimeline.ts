// src/routes/liveTimeline.ts
import { FastifyInstance } from "fastify";
import { ok } from "../http/response";

import { listAlerts } from "../alerts/alertsStore";
import { listSignals } from "../strategies/signals";
import { listLiveTrades } from "../trading/liveTradeStore";

import { getKillSwitch } from "../risk/killSwitch";
import { getKillState } from "../risk/riskStore";

function safeStr(x: any): string {
  return typeof x === "string" ? x : "";
}

function toMs(x: any): number {
  const s = safeStr(x);
  const ms = Date.parse(s);
  return Number.isFinite(ms) ? ms : 0;
}

export type TimelineItem = {
  ts: string;
  type:
    | "ALERT"
    | "SIGNAL"
    | "LIVE_TRADE"
    | "KILL_SWITCH"
    | "GLOBAL_KILL"
    | "STRATEGY_KILL"
    | "CIRCUIT_BREAKER"
    | "STRATEGY_BREAKER";
  level?: "INFO" | "WARN" | "ERROR";
  title: string;
  message?: string;
  meta?: any;
};

export type BuildTimelineOpts = {
  limit?: number;
  includeSignals?: boolean;
  includeAlerts?: boolean;
  includeTrades?: boolean;
  includeState?: boolean;
};

function tryGetCircuitBreakerState(): any | null {
  try {
    const m = require("../risk/circuitBreaker");
    if (typeof m.getCircuitBreakerState === "function") return m.getCircuitBreakerState();
    if (typeof m.getCircuitBreaker === "function") return m.getCircuitBreaker();
    return null;
  } catch {
    return null;
  }
}

function tryGetStrategyBreakerState(): any | null {
  try {
    const m = require("../risk/strategyDrawdownBreaker");
    if (typeof m.getStrategyDrawdownState === "function") return m.getStrategyDrawdownState();
    return null;
  } catch {
    return null;
  }
}

function stateToTimeline(): TimelineItem[] {
  const out: TimelineItem[] = [];

  // KillSwitch (file persisted)
  try {
    const ks = getKillSwitch();
    if (ks?.enabledAt || ks?.updatedAt) {
      out.push({
        ts: ks.enabledAt ?? ks.updatedAt ?? new Date().toISOString(),
        type: "KILL_SWITCH",
        level: ks.enabled ? "ERROR" : "INFO",
        title: ks.enabled ? "Kill switch enabled" : "Kill switch disabled",
        message: ks.reason,
        meta: ks,
      });
    }
  } catch {}

  // Global + per-strategy kill store (risk.kill.json)
  try {
    const st = getKillState();

    if (st.globalKillAt) {
      out.push({
        ts: st.globalKillAt,
        type: "GLOBAL_KILL",
        level: st.globalKill ? "ERROR" : "INFO",
        title: st.globalKill ? "Global kill enabled" : "Global kill disabled",
        message: st.globalKillReason,
        meta: { globalKill: st.globalKill },
      });
    }

    // strategy kills
    for (const [sid, info] of Object.entries(st.killedStrategies ?? {})) {
      out.push({
        ts: safeStr((info as any).at) || new Date().toISOString(),
        type: "STRATEGY_KILL",
        level: "ERROR",
        title: `Strategy killed: ${sid}`,
        message: safeStr((info as any).reason),
        meta: { strategyId: sid },
      });
    }
  } catch {}

  // Circuit breaker
  try {
    const cb = tryGetCircuitBreakerState();
    if (cb?.lockedAt || cb?.updatedAt) {
      out.push({
        ts: cb.lockedAt ?? cb.updatedAt ?? new Date().toISOString(),
        type: "CIRCUIT_BREAKER",
        level: cb.locked ? "ERROR" : "INFO",
        title: cb.locked ? "Circuit breaker LOCKED" : "Circuit breaker OK",
        message: cb.lockReason,
        meta: cb,
      });
    }
  } catch {}

  // Strategy breaker
  try {
    const sb = tryGetStrategyBreakerState();
    const kb = sb?.killedByBreaker ?? {};
    for (const [sid, raw] of Object.entries(kb)) {
      const info = raw as any;

      out.push({
        ts: safeStr(info.killedAt) || safeStr(info.ts) || new Date().toISOString(),
        type: "STRATEGY_BREAKER",
        level: "ERROR",
        title: `Strategy breaker killed: ${sid}`,
        message: safeStr(info.reason),
        meta: {
          strategyId: sid,
          ...(typeof info === "object" && info ? info : {}),
        },
      });
    }
  } catch {}

  return out;
}

export function buildLiveTimelineItems(opts: BuildTimelineOpts = {}) {
  const limit = Math.max(1, Math.min(500, Number(opts.limit ?? 100)));

  const includeSignals = opts.includeSignals ?? true;
  const includeAlerts = opts.includeAlerts ?? true;
  const includeTrades = opts.includeTrades ?? true;
  const includeState = opts.includeState ?? true;

  const items: TimelineItem[] = [];

  if (includeAlerts) {
    try {
      const alerts = listAlerts();
      for (const a of alerts) {
        items.push({
          ts: safeStr((a as any).ts) || new Date().toISOString(),
          type: "ALERT",
          level: (a as any).level ?? "INFO",
          title: safeStr((a as any).code ?? "ALERT"),
          message: safeStr((a as any).message),
          meta: (a as any).meta,
        });
      }
    } catch {}
  }

  if (includeSignals) {
    try {
      const sigs = listSignals();
      for (const s of sigs) {
        items.push({
          ts: safeStr((s as any).ts) || new Date().toISOString(),
          type: "SIGNAL",
          level: "INFO",
          title: `Signal: ${safeStr((s as any).strategyId)}`,
          message: safeStr((s as any).action ?? ""),
          meta: s,
        });
      }
    } catch {}
  }

  if (includeTrades) {
    try {
      const trades = listLiveTrades();
      for (const t of trades) {
        items.push({
          ts: safeStr((t as any).exitTs ?? (t as any).ts) || new Date().toISOString(),
          type: "LIVE_TRADE",
          level: String((t as any).pnl ?? "").startsWith("-") ? "ERROR" : "INFO",
          title: `Live trade: ${safeStr((t as any).strategyId)}`,
          message: `PnL=${(t as any).pnl} qty=${(t as any).qty} token=${safeStr((t as any).instrumentToken)}`,
          meta: t,
        });
      }
    } catch {}
  }

  if (includeState) {
    items.push(...stateToTimeline());
  }

  items.sort((a, b) => toMs(b.ts) - toMs(a.ts));

  return items.slice(0, limit);
}

export async function liveTimelineRoutes(app: FastifyInstance) {
  app.get("/live/timeline", async (req: any) => {
    const limit = Math.max(1, Math.min(500, Number(req.query?.limit ?? 100)));

    const includeSignals = String(req.query?.includeSignals ?? "true").toLowerCase() !== "false";
    const includeAlerts = String(req.query?.includeAlerts ?? "true").toLowerCase() !== "false";
    const includeTrades = String(req.query?.includeTrades ?? "true").toLowerCase() !== "false";
    const includeState = String(req.query?.includeState ?? "true").toLowerCase() !== "false";

    const items = buildLiveTimelineItems({
      limit,
      includeSignals,
      includeAlerts,
      includeTrades,
      includeState,
    });

    return ok({
      ts: new Date().toISOString(),
      limit,
      count: items.length,
      items,
    });
  });
}
