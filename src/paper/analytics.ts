import { listPaperTrades, listPaperPositions } from "./paperStore";

type Side = "BUY" | "SELL";

type Trade = {
  strategyId: string;
  instrumentToken: string;
  side: Side;
  qty: number;
  price: number;
  ts: string;
};

type EquityPoint = { ts: string; equity: number };

function sortByTs<T extends { ts: string }>(arr: T[]) {
  return [...arr].sort((a, b) => new Date(a.ts).getTime() - new Date(b.ts).getTime());
}

export function realizedPnlFromTrades(trades: Trade[]) {
  // FIFO per strategy+instrument
  const lots = new Map<string, { qty: number; price: number }[]>();
  let realized = 0;

  const sorted = sortByTs(trades);

  for (const t of sorted) {
    const key = `${t.strategyId}|${t.instrumentToken}`;
    if (!lots.has(key)) lots.set(key, []);
    const q = lots.get(key)!;

    if (t.side === "BUY") {
      q.push({ qty: t.qty, price: t.price });
      continue;
    }

    // SELL
    let remaining = t.qty;
    while (remaining > 0 && q.length > 0) {
      const lot = q[0];
      const matched = Math.min(lot.qty, remaining);
      realized += matched * (t.price - lot.price);
      lot.qty -= matched;
      remaining -= matched;
      if (lot.qty <= 0) q.shift();
    }
  }

  return realized;
}

export function equityCurve(strategyId?: string) {
  const allTrades = listPaperTrades() as any as Trade[];
  const trades = strategyId ? allTrades.filter(t => t.strategyId === strategyId) : allTrades;

  const sorted = sortByTs(trades);

  // realized equity only (v1). Later we’ll add starting capital.
  let cum = 0;
  const points: EquityPoint[] = [];

  // Track FIFO per strategy+instrument to compute realized incrementally
  const lots = new Map<string, { qty: number; price: number }[]>();

  for (const t of sorted) {
    const key = `${t.strategyId}|${t.instrumentToken}`;
    if (!lots.has(key)) lots.set(key, []);
    const q = lots.get(key)!;

    if (t.side === "BUY") {
      q.push({ qty: t.qty, price: t.price });
      // no realized change on buy
      points.push({ ts: t.ts, equity: Number(cum.toFixed(2)) });
      continue;
    }

    // SELL
    let remaining = t.qty;
    while (remaining > 0 && q.length > 0) {
      const lot = q[0];
      const matched = Math.min(lot.qty, remaining);
      cum += matched * (t.price - lot.price);
      lot.qty -= matched;
      remaining -= matched;
      if (lot.qty <= 0) q.shift();
    }

    points.push({ ts: t.ts, equity: Number(cum.toFixed(2)) });
  }

  return points;
}

export function maxDrawdown(points: EquityPoint[]) {
  let peak = -Infinity;
  let maxDd = 0;

  for (const p of points) {
    if (p.equity > peak) peak = p.equity;
    const dd = peak - p.equity;
    if (dd > maxDd) maxDd = dd;
  }
  return Number(maxDd.toFixed(2));
}

export function winLossStats(strategyId?: string) {
  const allTrades = listPaperTrades() as any as Trade[];
  const trades = strategyId ? allTrades.filter(t => t.strategyId === strategyId) : allTrades;

  // Pair sells with FIFO buys to compute per-close PnL chunks
  const sorted = sortByTs(trades);
  const lots = new Map<string, { qty: number; price: number }[]>();

  const realizedChunks: number[] = [];

  for (const t of sorted) {
    const key = `${t.strategyId}|${t.instrumentToken}`;
    if (!lots.has(key)) lots.set(key, []);
    const q = lots.get(key)!;

    if (t.side === "BUY") {
      q.push({ qty: t.qty, price: t.price });
      continue;
    }

    let remaining = t.qty;
    while (remaining > 0 && q.length > 0) {
      const lot = q[0];
      const matched = Math.min(lot.qty, remaining);
      realizedChunks.push(matched * (t.price - lot.price));
      lot.qty -= matched;
      remaining -= matched;
      if (lot.qty <= 0) q.shift();
    }
  }

  const wins = realizedChunks.filter(x => x > 0);
  const losses = realizedChunks.filter(x => x < 0);

  const total = realizedChunks.length;
  const winRate = total ? (wins.length / total) * 100 : 0;

  const avgWin = wins.length ? wins.reduce((a, b) => a + b, 0) / wins.length : 0;
  const avgLoss = losses.length ? losses.reduce((a, b) => a + b, 0) / losses.length : 0;

  return {
    tradesClosed: total,
    wins: wins.length,
    losses: losses.length,
    winRate: Number(winRate.toFixed(2)),
    avgWin: Number(avgWin.toFixed(2)),
    avgLoss: Number(avgLoss.toFixed(2)),
  };
}

export function snapshot(strategyId?: string) {
  const points = equityCurve(strategyId);
  const dd = maxDrawdown(points);
  const stats = winLossStats(strategyId);
  const positions = listPaperPositions();

  // Unrealized PnL sum (v1)
  const unrealized = positions
    .filter(p => !strategyId || p.strategyId === strategyId)
    .reduce((sum, p) => sum + (Number(p.unrealizedPnl) || 0), 0);

  const realized = points.length ? points[points.length - 1].equity : 0;

  return {
    strategyId: strategyId ?? "ALL",
    realizedPnl: Number(realized.toFixed(2)),
    unrealizedPnl: Number(unrealized.toFixed(2)),
    maxDrawdown: dd,
    ...stats,
    equityPoints: points,
  };
}
