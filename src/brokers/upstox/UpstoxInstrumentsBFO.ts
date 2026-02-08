// src/brokers/upstox/UpstoxInstrumentsBFO.ts
import fs from "fs";
import path from "path";
import zlib from "zlib";

export type UpstoxInstrument = {
  segment?: string;           // e.g. BSE_FO
  instrument_type?: string;   // e.g. CE / PE / FUT
  instrument_key?: string;    // e.g. BSE_FO|xxxxx
  underlying_symbol?: string; // e.g. SENSEX
  expiry?: number;            // epoch ms (in JSON docs sample)
  strike_price?: number;      // float
  lot_size?: number;
};

let DATA: UpstoxInstrument[] | null = null;

function cacheFile() {
  const p = process.env.UPSTOX_INSTRUMENTS_CACHE_FILE || "data/upstox_instruments_BSE.json";
  return path.isAbsolute(p) ? p : path.join(process.cwd(), p);
}
function ensureDir(fp: string) {
  fs.mkdirSync(path.dirname(fp), { recursive: true });
}
function safeNum(x: any): number {
  const n = Number(x);
  return Number.isFinite(n) ? n : 0;
}
function safeStr(x: any): string {
  return typeof x === "string" ? x : "";
}

async function download(url: string): Promise<Buffer> {
  const res = await fetch(url, {
    method: "GET",
    headers: {
      Accept: "application/json",
      // Some CDNs are picky; UA helps in practice
      "User-Agent": "Quantrich/1.0",
    },
  });
  if (!res.ok) {
    const txt = await res.text().catch(() => "");
    const e: any = new Error(`Instrument download failed ${res.status}`);
    e.statusCode = res.status;
    e.body = txt?.slice?.(0, 300);
    throw e;
  }
  const ab = await res.arrayBuffer();
  return Buffer.from(ab);
}

async function loadJsonArrayFromGz(url: string): Promise<any[]> {
  const gz = await download(url);
  const buf = zlib.gunzipSync(gz);
  const txt = buf.toString("utf8");
  const parsed = JSON.parse(txt);
  if (!Array.isArray(parsed)) return [];
  return parsed;
}

function normalizeRow(r: any): UpstoxInstrument {
  return {
    segment: safeStr(r.segment),
    instrument_type: safeStr(r.instrument_type),
    instrument_key: safeStr(r.instrument_key),
    underlying_symbol: safeStr(r.underlying_symbol),
    expiry: r.expiry != null ? safeNum(r.expiry) : undefined,
    strike_price: r.strike_price != null ? safeNum(r.strike_price) : undefined,
    lot_size: r.lot_size != null ? safeNum(r.lot_size) : undefined,
  };
}

export async function initUpstoxInstrumentsBFO(): Promise<{ loaded: boolean; count: number; from: string }> {
  if (DATA) return { loaded: true, count: DATA.length, from: "MEMORY" };

  const url = process.env.UPSTOX_INSTRUMENTS_URL || "";
  if (!url) throw new Error("UPSTOX_INSTRUMENTS_URL missing in .env");

  const fp = cacheFile();

  // 1) Cache
  try {
    if (fs.existsSync(fp)) {
      const raw = fs.readFileSync(fp, "utf8");
      const arr = JSON.parse(raw);
      if (Array.isArray(arr) && arr.length > 0) {
        DATA = arr.map(normalizeRow);
        return { loaded: true, count: DATA.length, from: "CACHE" };
      }
    }
  } catch {
    // fallthrough
  }

  // 2) Download
  const arr = await loadJsonArrayFromGz(url);
  ensureDir(fp);
  fs.writeFileSync(fp, JSON.stringify(arr), "utf8");

  DATA = arr.map(normalizeRow);
  return { loaded: true, count: DATA.length, from: "DOWNLOAD" };
}

export function listUpstoxInstruments(): UpstoxInstrument[] {
  return DATA ? [...DATA] : [];
}
