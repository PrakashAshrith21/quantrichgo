// src/backtest/types.ts
export type BtCandle = {
  ts: string;
  open: number;
  high: number;
  low: number;
  close: number;
};

export type BtSide = "BUY" | "SELL";

export type BtTrade = {
  id: string;
  ts: string;
  side: BtSide;
  qty: number;
  price: number;
  reason: string;
  meta?: any;
};

export type BtTrip = {
  entryTs: string;
  exitTs: string;
  qty: number;
  entryPrice: number;
  exitPrice: number;
  pnl: number;
};

export type BtPoint = {
  ts: string;
  equity: number;
  peak: number;
  drawdown: number; // <= 0
};

export type BacktestRequest = {
  strategy: {
    name?: string;
    instrumentToken: string;
    qty: number;
    fast: number;
    slow: number;
  };
  candles: BtCandle[];

  // optional execution assumptions
  feesPct?: number;      // e.g. 0.001 = 0.1%
  slippagePct?: number;  // e.g. 0.0005 = 0.05%
};

export type BacktestResult = {
  strategy: BacktestRequest["strategy"];
  summary: {
    trades: number;
    wins: number;
    losses: number;
    winRate: number;
    realizedPnl: number;
    maxDrawdown: number;
  };
  trades: BtTrade[];
  trips: BtTrip[];
  curve: BtPoint[];
};
