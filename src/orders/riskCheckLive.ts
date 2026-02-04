import { riskConfig } from "./riskConfig";
import { getDailyState } from "./riskState";

export type LiveOrderIntent = {
  instrumentToken: string;
  qty: number;
  price: number;
  strategyId?: string;
};

export type RiskDecision =
  | { ok: true }
  | { ok: false; code: string; message: string; meta?: any };

export function riskCheckLive(intent: LiveOrderIntent): RiskDecision {
  const cfg = riskConfig;

  if (cfg.killSwitch) {
    return { ok: false, code: "KILL_SWITCH", message: "LIVE blocked: kill switch is ON" };
  }

  if (!Number.isFinite(intent.qty) || intent.qty <= 0) {
    return { ok: false, code: "BAD_QTY", message: "Invalid qty" };
  }

  if (!Number.isFinite(intent.price) || intent.price <= 0) {
    return { ok: false, code: "BAD_PRICE", message: "Invalid price" };
  }

  if (!intent.instrumentToken) {
    return { ok: false, code: "BAD_INSTRUMENT", message: "Missing instrumentToken" };
  }

  // optional allowlist
  if (cfg.allowedInstruments.length > 0 && !cfg.allowedInstruments.includes(intent.instrumentToken)) {
    return {
      ok: false,
      code: "INSTRUMENT_NOT_ALLOWED",
      message: "Instrument not allowed by risk config",
      meta: { instrumentToken: intent.instrumentToken },
    };
  }

  const notional = intent.qty * intent.price;

  if (notional > cfg.maxOrderNotional) {
    return {
      ok: false,
      code: "MAX_ORDER_NOTIONAL",
      message: `Order notional ${notional} exceeds maxOrderNotional ${cfg.maxOrderNotional}`,
      meta: { notional, maxOrderNotional: cfg.maxOrderNotional },
    };
  }

  const daily = getDailyState();

  if (daily.orders + 1 > cfg.maxDailyOrders) {
    return {
      ok: false,
      code: "MAX_DAILY_ORDERS",
      message: `Daily orders limit reached (${daily.orders}/${cfg.maxDailyOrders})`,
      meta: { orders: daily.orders, maxDailyOrders: cfg.maxDailyOrders },
    };
  }

  if (daily.notional + notional > cfg.maxDailyNotional) {
    return {
      ok: false,
      code: "MAX_DAILY_NOTIONAL",
      message: `Daily notional limit reached (${daily.notional}/${cfg.maxDailyNotional})`,
      meta: { dailyNotional: daily.notional, maxDailyNotional: cfg.maxDailyNotional, notional },
    };
  }

  return { ok: true };
}
