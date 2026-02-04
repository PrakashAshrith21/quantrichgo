import fs from "fs";
import path from "path";

export type KillState = {
  // master kill switch (blocks LIVE + stops runner)
  globalKill: boolean;
  globalKillReason?: string;
  globalKillAt?: string;

  // per strategy kill switches
  killedStrategies: Record<string, { reason?: string; at: string }>;
};

const FILE = path.join(process.cwd(), "risk.kill.json");

let STATE: KillState = {
  globalKill: false,
  killedStrategies: {},
};

function load() {
  if (!fs.existsSync(FILE)) return;
  try {
    const raw = JSON.parse(fs.readFileSync(FILE, "utf8"));
    STATE = {
      globalKill: Boolean(raw?.globalKill),
      globalKillReason: raw?.globalKillReason,
      globalKillAt: raw?.globalKillAt,
      killedStrategies: raw?.killedStrategies ?? {},
    };
  } catch {
    // keep defaults
  }
}

function persist() {
  fs.writeFileSync(FILE, JSON.stringify(STATE, null, 2));
}

// load at import time
load();

export function getKillState() {
  return STATE;
}

export function isGlobalKilled() {
  return STATE.globalKill === true;
}

export function isStrategyKilled(strategyId: string) {
  return Boolean(STATE.killedStrategies?.[strategyId]);
}

export function killGlobal(reason?: string) {
  STATE.globalKill = true;
  STATE.globalKillReason = reason ?? "MANUAL_KILL";
  STATE.globalKillAt = new Date().toISOString();
  persist();
  return STATE;
}

export function unkillGlobal() {
  STATE.globalKill = false;
  STATE.globalKillReason = undefined;
  STATE.globalKillAt = undefined;
  persist();
  return STATE;
}

export function killStrategy(strategyId: string, reason?: string) {
  if (!strategyId) return STATE;
  STATE.killedStrategies[strategyId] = {
    reason: reason ?? "MANUAL_KILL",
    at: new Date().toISOString(),
  };
  persist();
  return STATE;
}

export function unkillStrategy(strategyId: string) {
  if (!strategyId) return STATE;
  delete STATE.killedStrategies[strategyId];
  persist();
  return STATE;
}
