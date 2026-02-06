// src/strategies/runtime.ts

export type StrategyRuntime = {
  strategyId: string;

  lastFast: number | null;
  lastSlow: number | null;

  inPosition: boolean;

  lastSignal?: "BUY" | "SELL" | "NONE";
  lastTs?: string;
  lastRelation?: "ABOVE" | "BELOW" | "EQUAL";

  cooldownUntil?: string;
};

// ✅ Avoid duplicate module instances under ts-node/nodemon
const g = globalThis as any;
const RT: Map<string, StrategyRuntime> = g.__QX_STRATEGY_RT__ ?? new Map<string, StrategyRuntime>();
g.__QX_STRATEGY_RT__ = RT;

export function getRuntime(strategyId: string): StrategyRuntime {
  const existing = RT.get(strategyId);
  if (existing) return existing;

  const fresh: StrategyRuntime = {
    strategyId,
    lastFast: null,
    lastSlow: null,
    inPosition: false,
    lastSignal: "NONE",
  };

  RT.set(strategyId, fresh);
  return fresh;
}

export function setRuntime(strategyId: string, patch: Partial<StrategyRuntime>) {
  const rt = getRuntime(strategyId);

  // ✅ correct merge (no placeholders)
  const next: StrategyRuntime = {
    ...rt,
    ...patch,
    strategyId, // never allow overwrite
  };

  RT.set(strategyId, next);
  return next;
}

export function listRuntimes() {
  return Array.from(RT.values());
}
