export type StrategyType = "EMA_CROSS";
export type StrategySide = "LONG_ONLY";
export type ExecutionMode = "PAPER" | "LIVE";

export type Strategy = {
  id: string;
  name: string;

  type: StrategyType;
  side: StrategySide;

  instrumentToken: string;
  qty: number;

  fast: number;
  slow: number;

  enabled: boolean;

  // ✅ PAPER by default; can switch to LIVE per strategy
  executionMode: ExecutionMode;

  createdAt: string;
  updatedAt: string;
};

export type Candle = {
  instrumentToken: string;
  ts: string; // ISO string
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number; // ✅ optional (fixes your market.ts volume issue)
};
