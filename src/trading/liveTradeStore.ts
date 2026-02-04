// src/trading/liveTradeStore.ts

export type LiveTrade = {
  mode: "LIVE";
  strategyId: string;
  instrumentToken: string;

  entryTs: string;
  exitTs: string;

  entryPrice: number;
  exitPrice: number;

  qty: number;
  pnl: number;
};

const LIVE_TRADES: LiveTrade[] = [];

export function recordLiveTrade(t: LiveTrade) {
  LIVE_TRADES.push(t);
}

export function listLiveTrades(): LiveTrade[] {
  return [...LIVE_TRADES];
}
