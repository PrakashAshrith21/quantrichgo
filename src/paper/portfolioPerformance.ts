import { PaperTrade } from "./paperStore";
import { buildStrategyPerformance } from "./performance";

export type PortfolioPoint = {
  ts: string;
  equity: number;
  peak: number;
  drawdown: number;
};

function round2(n: number) {
  return Number(n.toFixed(2));
}

export function buildPortfolioPerformance(allTrades: PaperTrade[]) {
  const byStrategy = new Map<string, PaperTrade[]>();

  for (const t of allTrades) {
    if (!byStrategy.has(t.strategyId)) byStrategy.set(t.strategyId, []);
    byStrategy.get(t.strategyId)!.push(t);
  }

  const perStrategy = Array.from(byStrategy.entries()).map(([strategyId, trades]) => {
    const perf = buildStrategyPerformance(trades);
    return {
      strategyId,
      summary: perf.summary,
      curve: perf.curve,
      trips: perf.trips,
    };
  });

  type Trip = { exitTs: string; pnl: number };
  const allTrips: Trip[] = [];

  for (const s of perStrategy) {
    for (const tr of s.trips) {
      allTrips.push({ exitTs: tr.exitTs, pnl: tr.pnl });
    }
  }

  allTrips.sort((a, b) => new Date(a.exitTs).getTime() - new Date(b.exitTs).getTime());

  let equity = 0;
  let peak = 0;
  let maxDdAbs = 0;

  const curve: PortfolioPoint[] = [];

  for (const tr of allTrips) {
    equity = round2(equity + tr.pnl);
    peak = Math.max(peak, equity);
    const dd = round2(equity - peak);
    maxDdAbs = Math.max(maxDdAbs, Math.abs(dd));

    curve.push({
      ts: tr.exitTs,
      equity,
      peak: round2(peak),
      drawdown: dd,
    });
  }

  const realizedPnl = curve.length ? curve[curve.length - 1].equity : 0;

  const portfolioSummary = {
    realizedPnl: round2(realizedPnl),
    maxDrawdown: round2(maxDdAbs),
    strategies: perStrategy.length,
    tradesClosed: allTrips.length,
  };

  return { portfolioSummary, curve, perStrategy };
}
