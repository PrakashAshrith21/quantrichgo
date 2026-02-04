import { listStrategies } from "./store";
import { getRuntime } from "./runtime";
import { listPaperPositions, listPaperTrades } from "../paper/paperStore";
import { getRunnerHealth } from "../runner/health";

type HealthRow = {
  strategyId: string;
  name: string;
  enabled: boolean;
  instrumentToken: string;

  // runner info
  runnerRunning: boolean;
  runnerLastTickAt?: string;

  // strategy runtime
  lastCandleAt?: string;      // from runtime.lastTs
  lastSignal?: string;        // BUY/SELL/NONE
  lastRelation?: string;      // ABOVE/BELOW/EQUAL
  cooldownUntil?: string;

  // paper execution truth
  positionQty: number;
  lastTradeAt?: string;

  // derived flags
  staleSeconds?: number;
  status: "OK" | "NO_TICKS" | "STALE" | "STUCK" | "COOLDOWN";
  notes: string[];
};

function secondsSince(iso?: string) {
  if (!iso) return null;
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return null;
  return Math.floor((Date.now() - t) / 1000);
}

export function getStrategyHealth() {
  const runner = getRunnerHealth();
  const strategies = listStrategies();

  const positions = listPaperPositions();
  const trades = listPaperTrades();

  const rows: HealthRow[] = [];

  for (const s of strategies) {
    const rt = getRuntime(s.id);

    const pos = positions.find(
      (p) => p.strategyId === s.id && p.instrumentToken === s.instrumentToken
    );
    const positionQty = pos?.qty ?? 0;

    const lastTrade = trades.find((t) => t.strategyId === s.id); // newest first in our store
    const lastTradeAt = lastTrade?.ts;

    const lastCandleAt = rt.lastTs;
    const stale = secondsSince(lastCandleAt);

    const notes: string[] = [];

    let status: HealthRow["status"] = "OK";

    if (!runner.running) {
      status = "NO_TICKS";
      notes.push("Runner is OFF");
    } else if (!runner.lastTickAt) {
      status = "NO_TICKS";
      notes.push("Runner has no lastTickAt yet");
    } else {
      // runner running
      if (!lastCandleAt) {
        status = "STUCK";
        notes.push("No candles processed for this strategy yet");
      } else if (stale != null && stale > 20) {
        status = "STALE";
        notes.push(`No candle update for ${stale}s`);
      }
    }

    // cooldown flag (doesn't override STUCK/STALE)
    if (rt.cooldownUntil) {
      const cd = secondsSince(rt.cooldownUntil);
      if (cd != null && cd < 0) {
        if (status === "OK") status = "COOLDOWN";
        notes.push("In cooldown");
      }
    }

    // helpful note: runtime position vs actual
    if (rt.inPosition !== (positionQty > 0)) {
      notes.push("Runtime position differs from paper position (restart-safe reconciliation expected)");
    }

    rows.push({
      strategyId: s.id,
      name: s.name,
      enabled: s.enabled,
      instrumentToken: s.instrumentToken,

      runnerRunning: runner.running,
      runnerLastTickAt: runner.lastTickAt,

      lastCandleAt,
      lastSignal: rt.lastSignal ?? "NONE",
      lastRelation: rt.lastRelation,
      cooldownUntil: rt.cooldownUntil,

      positionQty,
      lastTradeAt,

      staleSeconds: stale ?? undefined,
      status,
      notes,
    });
  }

  // show enabled first
  rows.sort((a, b) => Number(b.enabled) - Number(a.enabled));

  return {
    runner: {
      running: runner.running,
      intervalMs: runner.intervalMs,
      tickCount: runner.tickCount,
      lastTickAt: runner.lastTickAt,
      lastError: runner.lastError,
      ltpNullStreak: runner.ltpNullStreak,
    },
    strategies: rows,
  };
}
