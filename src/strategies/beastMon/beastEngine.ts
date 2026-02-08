// src/strategies/beastMon/beastEngine.ts
import { getBeastState, setBeastEntry } from "./beastStore";
import { resolveSensexAtmCe } from "./sensexAtmCeResolver";

function safeNum(x: any): number {
  const n = Number(x);
  return Number.isFinite(n) ? n : 0;
}

function dayKeyIST(ts = new Date()): string {
  const dtf = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return dtf.format(ts);
}

function timeHHMMSS_IST(ts = new Date()): string {
  const dtf = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
  return dtf.format(ts);
}

function isMondayIST(ts = new Date()): boolean {
  const dtf = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Kolkata", weekday: "short" });
  return dtf.format(ts).toLowerCase().includes("mon");
}

function inTimeWindowIST(now: Date, start: string, end: string): boolean {
  const t = timeHHMMSS_IST(now);
  return t >= start && t <= end;
}

export type BeastScanInput = {
  now?: string;
  close: number;
  superTrend: number;
  ema30: number;
};

export type BeastDecision =
  | { action: "NOOP"; reason: string; ts: string }
  | { action: "EXIT"; reason: string; ts: string }
  | {
      action: "ENTRY";
      ts: string;
      selected: {
        instrumentKey: string;
        expiryEpoch?: number | null;
        strike: number;
        underlying: string;
        segment: string;
        lotSizeFromMaster?: number | null;
      };
      order: { side: "BUY"; optionType: "CE"; qty: number };
    };

export async function scanBeastMon(inp: BeastScanInput): Promise<BeastDecision> {
  const now = inp.now ? new Date(inp.now) : new Date();
  const ts = now.toISOString();

  // Monday gate
  if (!isMondayIST(now)) return { action: "NOOP", reason: "Not Monday (IST)", ts };

  const close = safeNum(inp.close);
  const st = safeNum(inp.superTrend);
  const ema = safeNum(inp.ema30);

  const istTime = timeHHMMSS_IST(now);

  // EXIT rules
  if (istTime > "09:45:00") return { action: "EXIT", reason: "Time > 09:45:00 IST", ts };
  if (close < st) return { action: "EXIT", reason: "Close < SuperTrend", ts };

  // Entry window
  if (!inTimeWindowIST(now, "09:24:00", "09:45:00")) {
    return { action: "NOOP", reason: "Outside entry window 09:24–09:45 IST", ts };
  }

  // Entry conditions
  if (!(close > st)) return { action: "NOOP", reason: "Close not above SuperTrend", ts };
  if (!(close > ema)) return { action: "NOOP", reason: "Close not above EMA30", ts };

  // One entry per IST day
  const dk = dayKeyIST(now);
  const s = getBeastState();
  if (s.lastEntryDayKeyIST === dk) {
    return { action: "NOOP", reason: "Entry already taken today", ts };
  }

  // ✅ ATM CE fallback resolver (uses instrument master)
  const r = resolveSensexAtmCe({ now, spot: close });

  if (!r.instrumentKey) {
    return {
      action: "NOOP",
      reason: `ATM CE not found in instrument master (seg=${r.segment}, underlying=${r.underlying}, strike=${r.atmStrike}). Instruments not loaded or wrong segment.`,
      ts,
    };
  }

  // lot sizing
  const lotSize = Math.max(1, safeNum(process.env.BEAST_LOT_SIZE ?? 20) || 20);
  const qtyLots = Math.max(1, safeNum(process.env.BEAST_QTY_LOTS ?? 2) || 2);
  const qty = lotSize * qtyLots;

  // Persist entry marker
  setBeastEntry({ dayKeyIST: r.dayKeyIST, ts, token: r.instrumentKey });

  return {
    action: "ENTRY",
    ts,
    selected: {
      instrumentKey: r.instrumentKey,
      expiryEpoch: r.expiryEpoch ?? null,
      strike: r.atmStrike,
      underlying: r.underlying,
      segment: r.segment,
      lotSizeFromMaster: r.lotSizeFromMaster ?? null,
    },
    order: { side: "BUY", optionType: "CE", qty },
  };
}
