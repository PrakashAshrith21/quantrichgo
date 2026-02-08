// src/risk/killSwitch.ts
import fs from "fs";
import path from "path";

export type KillSwitchState = {
  enabled: boolean;
  reason?: string;
  enabledBy?: string;
  enabledAt?: string;  // ISO
  updatedAt: string;   // ISO
};

const DEFAULT: KillSwitchState = {
  enabled: false,
  updatedAt: new Date().toISOString(),
};

let STATE: KillSwitchState = { ...DEFAULT };

function filePath() {
  const p = process.env.KILL_SWITCH_FILE || "data/kill_switch.json";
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

export function initKillSwitch() {
  const fp = filePath();
  if (!fs.existsSync(fp)) return;

  try {
    const raw = fs.readFileSync(fp, "utf8");
    const parsed = JSON.parse(raw);
    if (typeof parsed?.enabled === "boolean") {
      STATE = {
        enabled: Boolean(parsed.enabled),
        reason: parsed.reason ? String(parsed.reason) : undefined,
        enabledBy: parsed.enabledBy ? String(parsed.enabledBy) : undefined,
        enabledAt: parsed.enabledAt ? String(parsed.enabledAt) : undefined,
        updatedAt: parsed.updatedAt ? String(parsed.updatedAt) : new Date().toISOString(),
      };
    }
  } catch {
    // fail-closed preference would be enabled=true, but we avoid bricking system on a corrupted file.
    // You can harden later with "if corrupted => enabled".
  }
}

export function getKillSwitch(): KillSwitchState {
  return { ...STATE };
}

export function isKillSwitchEnabled(): boolean {
  return !!STATE.enabled;
}

function persist() {
  STATE.updatedAt = new Date().toISOString();
  atomicWrite(filePath(), STATE);
}

export function enableKillSwitch(args: { reason?: string; enabledBy?: string }) {
  const now = new Date().toISOString();
  STATE = {
    enabled: true,
    reason: args.reason?.trim() ? String(args.reason).trim() : "Manual kill switch enabled",
    enabledBy: args.enabledBy?.trim() ? String(args.enabledBy).trim() : "ADMIN",
    enabledAt: STATE.enabledAt ?? now,
    updatedAt: now,
  };
  persist();
  return getKillSwitch();
}

export function disableKillSwitch(args: { enabledBy?: string }) {
  STATE = {
    enabled: false,
    reason: undefined,
    enabledBy: args.enabledBy?.trim() ? String(args.enabledBy).trim() : "ADMIN",
    enabledAt: undefined,
    updatedAt: new Date().toISOString(),
  };
  persist();
  return getKillSwitch();
}
