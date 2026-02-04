// src/risk/riskConfig.ts
export type RiskLimits = {
  maxNotionalPerOrder: number;     // qty * price
  maxDailyLoss: number;            // negative number threshold (e.g. -2000)
  maxOpenPositionsPerStrategy: number;
  enabled: boolean;
};

// ✅ shared mutable config object (like executionConfig)
export const riskConfig: RiskLimits = {
  enabled: true,

  // safe defaults (tune later)
  maxNotionalPerOrder: 50_000,
  maxDailyLoss: -2_000,
  maxOpenPositionsPerStrategy: 1,
};
