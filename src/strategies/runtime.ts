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

const RT = new Map<string, StrategyRuntime>();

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
  const next = { ...rt, ...patch };
  RT.set(strategyId, next);
  return next;
}

export function listRuntimes() {
  return Array.from(RT.values());
}
