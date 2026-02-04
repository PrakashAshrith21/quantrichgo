import { QxOrderRequest } from "./types";

export function riskCheck(order: QxOrderRequest) {
  const reasons: string[] = [];
  const warnings: string[] = [];

  // Hard limits (safe defaults)
  if (order.qty > 2000) reasons.push("QTY_TOO_HIGH_V1_LIMIT_2000");

  // Basic sanity for LIMIT
  if (order.orderType === "LIMIT" && order.price && order.price > 1_000_000) {
    reasons.push("PRICE_TOO_HIGH_SANITY");
  }

  // SL sanity
  if ((order.orderType === "SL" || order.orderType === "SL-M") && !order.triggerPrice) {
    reasons.push("MISSING_TRIGGER_PRICE");
  }

  // Soft warnings
  if (order.product === "CO" || order.product === "OCO") {
    warnings.push("COVER/OCO ORDERS WILL BE RESTRICTED BY V2 RISK RULES");
  }

  return {
    passed: reasons.length === 0,
    reasons,
    warnings,
  };
}
