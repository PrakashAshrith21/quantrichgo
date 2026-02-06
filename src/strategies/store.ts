// src/strategies/store.ts

import { Strategy } from "./types";
import { strategyFileStore } from "../storage/strategyStore";

// ✅ Avoid duplicate module instances under ts-node/nodemon
const g = globalThis as any;
const STRATEGIES: Map<string, Strategy> = g.__QX_STRATEGIES__ ?? new Map<string, Strategy>();
g.__QX_STRATEGIES__ = STRATEGIES;

function normalizeStrategy(s: any): Strategy {
  // ✅ keep backward compatibility for older strategies.json
  return {
    ...s,
    enabled: Boolean(s.enabled),
    qty: Number(s.qty),
    fast: Number(s.fast),
    slow: Number(s.slow),
    executionMode: (s.executionMode ?? "PAPER") as Strategy["executionMode"],
    updatedAt: s.updatedAt ?? s.createdAt ?? new Date().toISOString(),
    createdAt: s.createdAt ?? new Date().toISOString(),
  };
}

function persist() {
  strategyFileStore.save(Array.from(STRATEGIES.values()));
}

export function initStrategyStore() {
  const all = strategyFileStore.load();
  STRATEGIES.clear();

  for (const s of all as any[]) {
    const normalized = normalizeStrategy(s);
    STRATEGIES.set(normalized.id, normalized);
  }

  // ✅ upgrade file on boot (adds executionMode defaults etc.)
  persist();
}

export function addStrategy(s: Strategy) {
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
    id: s.id, // never allow overwrite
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
