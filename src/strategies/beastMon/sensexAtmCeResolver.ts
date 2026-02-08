// src/strategies/beastMon/sensexAtmCeResolver.ts
import { listUpstoxInstruments } from "../../brokers/upstox/UpstoxInstrumentsBFO";

function safeNum(x: any): number {
  const n = Number(x);
  return Number.isFinite(n) ? n : 0;
}

function dayKeyIST(ts = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(ts); // YYYY-MM-DD
}

function istTodayEpochFloor(): number {
  // compare expiries by date; easiest: just use now epoch and pick >= now
  return Date.now();
}

function pickNearestExpiry(rows: any[]): number | null {
  const now = istTodayEpochFloor();
  const expiries = Array.from(
    new Set(rows.map((r) => Number(r.expiry)).filter((x) => Number.isFinite(x) && x > 0))
  ).sort((a, b) => a - b);

  for (const e of expiries) if (e >= now) return e;
  return expiries.length ? expiries[expiries.length - 1] : null;
}

export function resolveSensexAtmCe(args: { now?: Date; spot: number }) {
  const now = args.now ?? new Date();
  const spot = safeNum(args.spot);

  const step = Math.max(1, safeNum(process.env.BEAST_STRIKE_STEP ?? 100) || 100);
  const atmStrike = Math.round(spot / step) * step;

  const underlying = String(process.env.BEAST_UNDERLYING_SYMBOL || "SENSEX").toUpperCase();
  const seg = String(process.env.BEAST_SEGMENT || "BSE_FO").toUpperCase();

  const all = listUpstoxInstruments();

  const pool = all.filter((r: any) =>
    String(r.segment || "").toUpperCase() === seg &&
    String(r.underlying_symbol || "").toUpperCase() === underlying &&
    String(r.instrument_type || "").toUpperCase() === "CE" &&
    Number(r.strike_price) === atmStrike
  );

  const expiry = pickNearestExpiry(pool);
  const chosen = expiry
    ? pool.find((r: any) => Number(r.expiry) === expiry)
    : null;

  return {
    dayKeyIST: dayKeyIST(now),
    spot,
    step,
    atmStrike,
    segment: seg,
    underlying,
    expiryEpoch: expiry ?? null,
    instrumentKey: chosen?.instrument_key ?? null,
    lotSizeFromMaster: chosen?.lot_size ?? null,
  };
}
