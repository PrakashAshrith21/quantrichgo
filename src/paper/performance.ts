import { PaperTrade } from "./paperStore";

export type StrategySummary = {
  trades: number;
  wins: number;
  losses: number;
  realizedPnl: number;
  winRate: number;
};

export type StrategyTrip = {
  entryTs: string;
  exitTs: string;
  side: "BUY" | "SELL";
  qty: number;
  entryPrice: number;
  exitPrice: number;
  pnl: number;
};

export type StrategyCurvePoint = {
  ts: string;
  equity: number;
};

function round2(n: number) {
  return Number(n.toFixed(2));
}

export function buildStrategyPerformance(trades: PaperTrade[]) {
  const trips: StrategyTrip[] = [];

  let open: PaperTrade | null = null;

  for (const t of trades) {
    if (!open && t.side === "BUY") {
      open = t;
      continue;
    }

    if (open && t.side === "SELL") {
      const pnl = round2((t.price - open.price) * t.qty);

      trips.push({
        entryTs: open.ts,
        exitTs: t.ts,
        side: "BUY",
        qty: t.qty,
        entryPrice: open.price,
        exitPrice: t.price,
        pnl,
      });

      open = null;
    }
  }

  let equity = 0;
  let wins = 0;
  let losses = 0;

  const curve: StrategyCurvePoint[] = [];

  for (const tr of trips) {
    equity = round2(equity + tr.pnl);

    if (tr.pnl >= 0) wins++;
    else losses++;

    curve.push({
      ts: tr.exitTs,
      equity,
    });
  }

  const summary: StrategySummary = {
    trades: trips.length,
    wins,
    losses,
    realizedPnl: round2(equity),
    winRate: trips.length ? round2((wins / trips.length) * 100) : 0,
  };

  return {
    summary,
    curve,
    trips,
  };
}
