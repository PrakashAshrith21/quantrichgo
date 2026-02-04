import crypto from "crypto";

export type Alert = {
  id: string;
  at: string;
  level: "INFO" | "WARN" | "ERROR";
  code: string;
  message: string;
  meta?: any;
};

const ALERTS: Alert[] = [];

export function pushAlert(a: Omit<Alert, "id" | "at">) {
  ALERTS.unshift({
    id: "al_" + crypto.randomBytes(6).toString("hex"),
    at: new Date().toISOString(),
    ...a,
  });

  if (ALERTS.length > 200) ALERTS.length = 200;
}

export function listAlerts() {
  return ALERTS;
}

export function clearAlerts() {
  ALERTS.length = 0;
}
