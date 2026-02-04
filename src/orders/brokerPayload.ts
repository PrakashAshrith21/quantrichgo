import { QxOrderRequest } from "./types";

export function buildUpstoxPayload(o: QxOrderRequest) {
  // This is NOT sent yet; it is for preview.
  return {
    quantity: o.qty,
    product: o.product,
    validity: o.validity,
    price: o.price ?? 0,
    tag: o.clientOrderId ?? o.tag ?? `qx_${Date.now()}`,
    instrument_token: o.instrumentToken,
    order_type: o.orderType,
    transaction_type: o.side,
    disclosed_quantity: 0,
    trigger_price: o.triggerPrice ?? 0,
  };
}
