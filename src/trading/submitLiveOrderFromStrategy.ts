// src/trading/submitLiveOrderFromStrategy.ts
import crypto from "crypto";
import { validateOrder } from "../orders/validate";
import { riskCheck } from "../orders/riskGate";
import { assertKillSwitchAllowed } from "../orders/killSwitchGate";
import { createOrder, transition, getOrder } from "../orders/store";

export type BrokerCode = "UPSTOX"; // extend later: | "ZERODHA" | "FYERS" ...

/**
 * Production entry point for strategies to submit LIVE orders.
 * - Uses SAME pipeline as HTTP /orders/place (validate → risk → store → QUEUED)
 * - Enforces kill switch for entries centrally
 * - Keeps broker hint for future routing (multi-broker)
 */
export async function submitLiveOrderFromStrategy(args: {
  broker: BrokerCode;

  strategyId: string;
  side: "BUY" | "SELL";
  qty: number;

  // Upstox instrument_key like "BSE_FO|828509" or whatever broker uses
  instrumentToken: string;

  product?: string; // default "I"
  orderType?: "MARKET" | "LIMIT" | "SL" | "SL-M";
  price?: number; // for LIMIT / SL
  triggerPrice?: number; // for SL / SL-M
  tag?: string;
}) {
  // ✅ hard gate: block new LIVE placements when kill switch is ON
  // (exits are handled separately by your execute.ts logic; here we treat all submits as placements)
  assertKillSwitchAllowed();

  const orderId = "ord_" + crypto.randomBytes(8).toString("hex");

  // Shape for validateOrder()
  const req: any = {
    broker: args.broker, // keep this for future multi-broker routing (validateOrder may ignore it)
    side: args.side,
    qty: args.qty,
    instrumentToken: args.instrumentToken,
    product: args.product ?? "I",
    orderType: args.orderType ?? "MARKET",
    price: args.price,
    triggerPrice: args.triggerPrice,
    tag: args.tag ?? `strat_${args.strategyId}_${Date.now()}`,
    validity: "DAY",
  };

  // 1) normalize + validate
  const normalized = validateOrder(req);

  // Ensure broker is preserved on normalized object for later routing.
  // This is safe even if validateOrder currently strips unknown fields.
  (normalized as any).broker = args.broker;

  // 2) risk gate (includes circuit breaker if wired there)
  const risk = riskCheck(normalized);

  // 3) store + state machine
  createOrder(orderId, normalized, args.strategyId);
  transition(orderId, "VALIDATED");

  if (!risk.passed) {
    transition(orderId, "RISK_REJECTED", risk.reasons.join(", "));
    const e: any = new Error(`RISK_REJECTED: ${risk.reasons.join(", ")}`);
    e.statusCode = 403;
    throw e;
  }

  transition(orderId, "RISK_PASSED");
  transition(orderId, "ACCEPTED");
  transition(orderId, "QUEUED", "STRATEGY_LIVE_SUBMIT");

  return getOrder(orderId);
}
