// src/orders/brokerPayload.ts
import { QxOrderRequest } from "./types";

function safeNum(x: any, def = 0): number {
  const n = Number(x);
  return Number.isFinite(n) ? n : def;
}

function safeStr(x: any, def = ""): string {
  return typeof x === "string" && x.trim() ? x.trim() : def;
}

/**
 * Build broker payload (PREVIEW ONLY).
 * Executor will construct final payload again before sending to broker.
 */
export function buildUpstoxPayload(o: QxOrderRequest) {
  if (!o?.instrumentToken) {
    throw new Error("instrumentToken missing");
  }

  if (!o?.side) {
    throw new Error("side missing");
  }

  if (!o?.orderType) {
    throw new Error("orderType missing");
  }

  const qty = safeNum(o.qty);
  if (qty <= 0) {
    throw new Error("qty must be > 0");
  }

  const tag =
    safeStr(o.clientOrderId) ||
    safeStr(o.tag) ||
    `qx_${Date.now()}`;

  return {
    // Required
    instrument_token: safeStr(o.instrumentToken),
    transaction_type: safeStr(o.side).toUpperCase(),     // BUY / SELL
    order_type: safeStr(o.orderType).toUpperCase(),      // MARKET / LIMIT / SL
    quantity: qty,

    // Product / validity
    product: safeStr(o.product || "I"),                  // default Intraday
    validity: safeStr(o.validity || "DAY"),

    // Prices (Upstox expects numbers even for MARKET)
    price: safeNum(o.price, 0),
    trigger_price: safeNum(o.triggerPrice, 0),

    // Client tag
    tag,
  };
}
