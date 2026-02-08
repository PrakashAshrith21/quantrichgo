// src/brokers/upstox/UpstoxOptionChain.ts
import { getUpstoxAccessTokenOrThrow } from "./UpstoxTokenProvider";

export type UpstoxOptionChainRow = {
  instrument_key: string;
  trading_symbol?: string;
  strike_price?: number;
  option_type?: "CE" | "PE";
  expiry?: string;

  delta?: number;
  open_interest?: number;
  volume?: number;
  ltp?: number;
};

function safeNum(x: any): number {
  const n = Number(x);
  return Number.isFinite(n) ? n : 0;
}
function safeStr(x: any): string {
  return typeof x === "string" ? x : "";
}

async function upstoxGet(url: string) {
  const token = getUpstoxAccessTokenOrThrow();

  const res = await fetch(url, {
    method: "GET",
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
  });

  const txt = await res.text();
  let data: any = {};
  try {
    data = txt ? JSON.parse(txt) : {};
  } catch {
    data = { raw: txt };
  }

  if (!res.ok) {
    const e: any = new Error(`Upstox GET failed ${res.status}`);
    e.url = url;
    e.details = data;
    throw e;
  }

  return data;
}

function dayKeyIST(d = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

/* ================= UNDERLYING DISCOVERY ================= */

async function resolveSensexUnderlyingKey(): Promise<string> {
  const raw = await upstoxGet("https://api.upstox.com/v2/option/underlying");
  const arr = raw?.data ?? raw;

  if (!Array.isArray(arr)) throw new Error("option/underlying malformed");

  const row = arr.find((x: any) =>
    String(x.symbol || "").toUpperCase().includes("SENSEX")
  );

  if (!row?.instrument_key) throw new Error("SENSEX underlying not found");

  return String(row.instrument_key);
}

/* ================= CONTRACTS ================= */

async function fetchContracts(underlyingKey: string) {
  const url =
    "https://api.upstox.com/v2/option/contract?instrument_key=" +
    encodeURIComponent(underlyingKey);

  const raw = await upstoxGet(url);
  return Array.isArray(raw?.data) ? raw.data : [];
}

function pickNearestExpiry(rows: any[]): string {
  const today = dayKeyIST();

  const expiries = Array.from(
    new Set(rows.map((r) => String(r.expiry)).filter(Boolean))
  ).sort();

  for (const e of expiries) if (e >= today) return e;
  if (!expiries.length) throw new Error("No expiries found");
  return expiries[expiries.length - 1];
}

/* ================= OPTION CHAIN ================= */

export async function fetchUpstoxOptionChainForCurrentWeek() {
  // 1) discover correct SENSEX derivative underlying
  const underlyingKey = await resolveSensexUnderlyingKey();

  // 2) contracts → expiry
  const contracts = await fetchContracts(underlyingKey);
  const expiryDate = pickNearestExpiry(contracts);

  // 3) option chain
  const url =
    "https://api.upstox.com/v2/option/chain?instrument_key=" +
    encodeURIComponent(underlyingKey) +
    "&expiry_date=" +
    encodeURIComponent(expiryDate);

  const raw = await upstoxGet(url);
  const arr = raw?.data ?? raw;

  if (!Array.isArray(arr)) throw new Error("option/chain malformed");

  const rows: UpstoxOptionChainRow[] = arr.map((r: any) => ({
    instrument_key: safeStr(r.instrument_key),
    trading_symbol: safeStr(r.trading_symbol),
    strike_price: safeNum(r.strike_price),
    option_type: safeStr(r.option_type) as any,
    expiry: safeStr(r.expiry),
    delta: safeNum(r.delta ?? r.greeks?.delta),
    open_interest: safeNum(r.open_interest),
    volume: safeNum(r.volume),
    ltp: safeNum(r.ltp),
  }));

  return { underlyingKey, expiryDate, rows };
}
