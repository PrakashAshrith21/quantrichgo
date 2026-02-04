import fs from "fs";
import path from "path";
import crypto from "crypto";

export type AlertLevel = "INFO" | "WARN" | "ERROR";

export type AlertEvent = {
  id: string;
  at: string;
  level: AlertLevel;
  code: string;
  message: string;
  meta?: Record<string, any>;
};

const ALERTS: AlertEvent[] = [];
const MAX_IN_MEMORY = 200;

const LOG_FILE = path.join(process.cwd(), "alerts.log");

export function emitAlert(level: AlertLevel, code: string, message: string, meta?: Record<string, any>) {
  const evt: AlertEvent = {
    id: "al_" + crypto.randomBytes(6).toString("hex"),
    at: new Date().toISOString(),
    level,
    code,
    message,
    meta,
  };

  ALERTS.unshift(evt);
  if (ALERTS.length > MAX_IN_MEMORY) ALERTS.pop();

  try {
    fs.appendFileSync(LOG_FILE, JSON.stringify(evt) + "\n", "utf8");
  } catch {
    // ignore in v1
  }

  return evt;
}

export function listAlerts(limit = 50) {
  return ALERTS.slice(0, Math.max(1, Math.min(200, limit)));
}
