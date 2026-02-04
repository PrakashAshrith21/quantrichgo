export type RiskConfig = {
  killSwitch: boolean;

  // daily limits
  maxDailyOrders: number;
  maxDailyNotional: number;

  // per order limit
  maxOrderNotional: number;

  // optional allowlist (empty means allow all)
  allowedInstruments: string[];
};

// Single source of truth (in-memory, admin-editable)
export const riskConfig: RiskConfig = {
  killSwitch: false,

  maxDailyOrders: Number(process.env.RISK_MAX_DAILY_ORDERS ?? 20),
  maxDailyNotional: Number(process.env.RISK_MAX_DAILY_NOTIONAL ?? 5000),
  maxOrderNotional: Number(process.env.RISK_MAX_ORDER_NOTIONAL ?? 2000),

  allowedInstruments: (process.env.RISK_ALLOWED_INSTRUMENTS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean),
};
