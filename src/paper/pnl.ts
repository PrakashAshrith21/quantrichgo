import { listPaperTrades } from "./paperStore";

type Side = "BUY" | "SELL";

type Trade = {
  strategyId: string;
  instrumentToken: string;
  side: Side;
  qty: number;
  price: number;
  ts: string;
};

type Lot = { qty: number; price: number };

export function computeRealizedPnl(trades: Trade[]) {
  // FIFO per strategy+instrument
  const lots = new Map<string, Lot[]>(); // key = strategyId|instrumentToken
  let realized = 0;

  const sorted = [...trades].sort((a, b) => new Date(a.ts).getTime() - new Date(b.ts).getTime());

  for (const t of sorted) {
    const key = `${t.strategyId}|${t.instrumentToken}`;
    const q = Number(t.qty);
    const p = Number(t.price);

    if (!lots.has(key)) lots.set(key, []);
    const queue = lots.get(key)!;

    if (t.side === "BUY") {
      queue.push({ qty: q, price: p });
      continue;
    }

    // SELL: match against buys
    let remaining = q;
    while (remaining > 0 && queue.length > 0) {
      const lot = queue[0];
      const matched = Math.min(lot.qty, remaining);

      realized += matched * (p - lot.price);

      lot.qty -= matched;
      remaining -= matched;

      if (lot.qty <= 0) queue.shift();
    }

    // If remaining > 0, it means selling without inventory. In v1 we ignore extra.
  }

  return realized;
}

export function pnlSummary(strategyId?: string) {
  const all = listPaperTrades() as any as Trade[];

  const filtered = strategyId ? all.filter(t => t.strategyId === strategyId) : all;

  // group by strategy
  const byStrategy = new Map<string, Trade[]>();
  for (const t of filtered) {
    if (!byStrategy.has(t.strategyId)) byStrategy.set(t.strategyId, []);
    byStrategy.get(t.strategyId)!.push(t);
  }

  const rows = Array.from(byStrategy.entries()).map(([sid, trades]) => {
    const realized = computeRealizedPnl(trades);
    return { strategyId: sid, realizedPnl: Number(realized.toFixed(2)), trades: trades.length };
  });

  // sort most trades first
  rows.sort((a, b) => b.trades - a.trades);

  return rows;
}
