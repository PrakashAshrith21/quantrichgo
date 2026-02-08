// src/orders/fillLedger.ts
import fs from "fs";
import path from "path";

type LedgerEntry = {
  appliedQty: number;     // how much we've already applied to positions
  updatedAt: string;      // ISO
  brokerOrderId?: string; // optional for debugging
};

type LedgerFile = {
  version: 1;
  updatedAt: string;
  entries: Record<string, LedgerEntry>; // key = orderId
};

const LEDGER = new Map<string, LedgerEntry>();

let DIRTY = false;
let FLUSH_TIMER: NodeJS.Timeout | null = null;

function safeNum(x: any): number {
  const n = Number(x);
  return Number.isFinite(n) ? n : 0;
}

function ledgerFilePath() {
  const p = process.env.FILL_LEDGER_FILE || "data/fill_ledger.json";
  return path.isAbsolute(p) ? p : path.join(process.cwd(), p);
}

function ensureDir(filePath: string) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
}

function atomicWriteJson(filePath: string, obj: any) {
  ensureDir(filePath);
  const tmp = filePath + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(obj, null, 2), "utf8");
  fs.renameSync(tmp, filePath);
}

function scheduleFlush() {
  if (FLUSH_TIMER) return;
  FLUSH_TIMER = setTimeout(() => {
    FLUSH_TIMER = null;
    flushFillLedgerSync();
  }, 750); // throttle disk writes
}

function cleanupOldEntries(days = 7) {
  const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
  for (const [orderId, e] of LEDGER.entries()) {
    const t = Date.parse(e.updatedAt);
    if (Number.isFinite(t) && t < cutoff) {
      LEDGER.delete(orderId);
      DIRTY = true;
    }
  }
}

export function initFillLedger() {
  const file = ledgerFilePath();
  try {
    if (!fs.existsSync(file)) return;

    const raw = fs.readFileSync(file, "utf8");
    const parsed = JSON.parse(raw) as LedgerFile;

    if (!parsed || parsed.version !== 1 || !parsed.entries) return;

    for (const [orderId, entry] of Object.entries(parsed.entries)) {
      const appliedQty = safeNum((entry as any).appliedQty);
      const updatedAt = String((entry as any).updatedAt ?? "");
      if (appliedQty >= 0 && updatedAt) {
        LEDGER.set(orderId, {
          appliedQty,
          updatedAt,
          brokerOrderId: (entry as any).brokerOrderId ? String((entry as any).brokerOrderId) : undefined,
        });
      }
    }

    // production hygiene
    cleanupOldEntries(7);
  } catch {
    // fail-closed behavior: ignore corrupted file but do not crash server
    // (ledger will rebuild as orders fill)
  }
}

/** Return how much qty we have already applied to livePositionStore for this order */
export function getAppliedQty(orderId: string): number {
  return LEDGER.get(orderId)?.appliedQty ?? 0;
}

/** Set applied qty (absolute). Use carefully. */
export function setAppliedQty(orderId: string, qty: number, brokerOrderId?: string) {
  const appliedQty = Math.max(0, safeNum(qty));
  LEDGER.set(orderId, {
    appliedQty,
    updatedAt: new Date().toISOString(),
    brokerOrderId,
  });
  DIRTY = true;
  scheduleFlush();
}

/** Add a delta to applied qty (most common path) */
export function addAppliedDelta(orderId: string, delta: number, brokerOrderId?: string) {
  const d = safeNum(delta);
  if (d <= 0) return;

  const cur = getAppliedQty(orderId);
  setAppliedQty(orderId, cur + d, brokerOrderId);
}

/** Clear ledger record once order is terminal (FILLED/CANCELLED/REJECTED) */
export function clearAppliedQty(orderId: string) {
  if (LEDGER.delete(orderId)) {
    DIRTY = true;
    scheduleFlush();
  }
}

/** Persist now (sync). Call on shutdown hooks. */
export function flushFillLedgerSync() {
  if (!DIRTY) return;

  cleanupOldEntries(7);

  const file = ledgerFilePath();
  const entries: Record<string, LedgerEntry> = {};
  for (const [orderId, e] of LEDGER.entries()) {
    entries[orderId] = e;
  }

  const payload: LedgerFile = {
    version: 1,
    updatedAt: new Date().toISOString(),
    entries,
  };

  try {
    atomicWriteJson(file, payload);
    DIRTY = false;
  } catch {
    // do not crash; we'll retry next flush
  }
}
