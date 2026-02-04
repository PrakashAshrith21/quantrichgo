import { Strategy } from "./types";
import { strategyFileStore } from "../storage/strategyStore";

const STRATEGIES = new Map<string, Strategy>();

// ✅ normalize old strategies loaded from disk (backward compatible)
function normalizeStrategy(s: any): Strategy {
  return {
    ...s,
    // default for older saved strategies.json
    executionMode: (s.executionMode ?? "PAPER") as Strategy["executionMode"],
  };
}

// ✅ set default while loading
export function initStrategyStore() {
  const all = strategyFileStore.load();

  for (const s of all as any[]) {
    const patched = {
      ...s,
      executionMode: s.executionMode ?? "PAPER",
    };
    STRATEGIES.set(patched.id, patched);
  }

  // ✅ persist once so file gets upgraded
  persist();
}

// ✅ persist to disk after each mutation
function persist() {
  strategyFileStore.save(Array.from(STRATEGIES.values()));
}

export function addStrategy(s: Strategy) {
  // make sure even new ones always have executionMode
  const normalized = normalizeStrategy(s);

  STRATEGIES.set(normalized.id, normalized);
  persist();
  return normalized;
}

export function getStrategy(id: string) {
  return STRATEGIES.get(id) ?? null;
}

export function listStrategies() {
  return Array.from(STRATEGIES.values());
}

export function updateStrategy(id: string, patch: Partial<Strategy>) {
  const s = STRATEGIES.get(id);
  if (!s) return null;

  const updated: Strategy = normalizeStrategy({
    ...s,
    ...patch,
    updatedAt: new Date().toISOString(),
  });

  STRATEGIES.set(id, updated);
  persist();
  return updated;
}

export function deleteStrategy(id: string) {
  const s = STRATEGIES.get(id);
  if (!s) return null;

  STRATEGIES.delete(id);
  persist();
  return s;
}
