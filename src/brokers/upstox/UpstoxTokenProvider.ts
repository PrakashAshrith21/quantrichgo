// src/brokers/upstox/UpstoxTokenProvider.ts
import {
  readUpstoxToken,
  writeUpstoxToken,
  UpstoxTokenRecord,
} from "../../storage/upstoxTokenStore";

function base64UrlDecode(input: string): string {
  const pad = "=".repeat((4 - (input.length % 4)) % 4);
  const b64 = (input + pad).replace(/-/g, "+").replace(/_/g, "/");
  return Buffer.from(b64, "base64").toString("utf8");
}

function tryGetJwtExpSeconds(accessToken: string): number | null {
  const parts = accessToken.split(".");
  if (parts.length < 2) return null;
  try {
    const payload = JSON.parse(base64UrlDecode(parts[1]));
    const exp = Number(payload?.exp);
    return Number.isFinite(exp) && exp > 0 ? exp : null; // seconds epoch
  } catch {
    return null;
  }
}

// Convert an IST datetime to a UTC Date by subtracting 05:30.
// Date.UTC handles under/overflow correctly.
function istToUtcDate(y: number, m: number, d: number, hh: number, mm: number, ss = 0) {
  // IST = UTC + 05:30  => UTC = IST - 05:30
  return new Date(Date.UTC(y, m - 1, d, hh - 5, mm - 30, ss));
}

function getISTParts(now = new Date()) {
  const dtf = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });

  const parts = dtf.formatToParts(now);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);

  return {
    y: get("year"),
    m: get("month"),
    d: get("day"),
    hh: get("hour"),
    mm: get("minute"),
    ss: get("second"),
  };
}

/**
 * Upstox access tokens are valid until the next 03:30 AM IST boundary.
 * We compute the next occurrence of 03:30 IST.
 */
function computeNext0330ISTasUTC(now = new Date()): Date {
  const ist = getISTParts(now);

  // today 03:30 IST (in UTC)
  const today0330Utc = istToUtcDate(ist.y, ist.m, ist.d, 3, 30, 0);

  // If current time (UTC) is BEFORE today 03:30 IST moment => expiry is today 03:30 IST
  // else expiry is tomorrow 03:30 IST.
  if (now.getTime() < today0330Utc.getTime()) return today0330Utc;

  // tomorrow 03:30 IST
  return istToUtcDate(ist.y, ist.m, ist.d + 1, 3, 30, 0);
}

export function getUpstoxAccessTokenOrThrow(): string {
  const rec = readUpstoxToken();
  if (!rec?.accessToken) {
    throw new Error("Upstox token missing. Set it via POST /admin/upstox/token");
  }

  const expMs = Date.parse(rec.expiresAt);
  if (!Number.isFinite(expMs) || Date.now() >= expMs) {
    throw new Error("Upstox token expired. Set a fresh token via POST /admin/upstox/token");
  }

  return rec.accessToken;
}

export function setUpstoxAccessToken(accessToken: string, meta?: UpstoxTokenRecord["meta"]) {
  const now = new Date();
  const jwtExp = tryGetJwtExpSeconds(accessToken); // seconds
  const ruleExpMs = computeNext0330ISTasUTC(now).getTime();

  // fail-closed: pick earlier of JWT exp and 03:30 IST boundary
  let expMs = ruleExpMs;
  if (jwtExp) expMs = Math.min(expMs, jwtExp * 1000);

  // hard cap: never accept > 36h from now
  expMs = Math.min(expMs, now.getTime() + 36 * 60 * 60 * 1000);

  const rec: UpstoxTokenRecord = {
    accessToken,
    savedAt: now.toISOString(),
    expiresAt: new Date(expMs).toISOString(),
    meta: meta ?? { source: "ADMIN_SET" },
  };

  writeUpstoxToken(rec);
  return rec;
}

export function getUpstoxTokenStatus() {
  const rec = readUpstoxToken();
  if (!rec) {
    return { present: false, expired: true, savedAt: null, expiresAt: null };
  }

  const expMs = Date.parse(rec.expiresAt);
  const expired = !Number.isFinite(expMs) || Date.now() >= expMs;

  return {
    present: true,
    expired,
    savedAt: rec.savedAt,
    expiresAt: rec.expiresAt,
    meta: rec.meta ?? {},
  };
}
