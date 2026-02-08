// src/trading/reconcileBrokerSnapshot.ts
import { fetchUpstoxHoldings, fetchUpstoxPositions } from "../brokers/upstox/UpstoxPortfolio";
import { setBrokerSnapshot, BrokerSnapshotPosition } from "./brokerSnapshotStore";

function safeNum(x: any): number {
  const n = Number(x);
  return Number.isFinite(n) ? n : 0;
}

export async function reconcileBrokerSnapshot() {
  const ts = new Date().toISOString();

  const [pos, hold] = await Promise.all([fetchUpstoxPositions(), fetchUpstoxHoldings()]);

  const out: BrokerSnapshotPosition[] = [];

  for (const p of pos) {
    const qty = safeNum(p.qty);
    if (qty === 0) continue;

    out.push({
      broker: "UPSTOX",
      source: "POSITIONS",
      instrumentToken: String(p.instrumentToken),
      symbol: p.symbol,
      exchange: p.exchange,
      product: p.product,
      qty,
      avgPrice: safeNum(p.avgPrice),
      ts,
    });
  }

  for (const h of hold) {
    const qty = safeNum(h.qty);
    if (qty === 0) continue;

    out.push({
      broker: "UPSTOX",
      source: "HOLDINGS",
      instrumentToken: String(h.instrumentToken),
      symbol: h.symbol,
      exchange: h.exchange,
      product: "CNC",
      qty,
      avgPrice: safeNum(h.avgPrice),
      ts,
    });
  }

  setBrokerSnapshot(out);

  return {
    ts,
    positions_total_raw: pos.length,
    holdings_total_raw: hold.length,
    active_nonzero: out.length,
    preview: out.slice(0, 20),
  };
}
