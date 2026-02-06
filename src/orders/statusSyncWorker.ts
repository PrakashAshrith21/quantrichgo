// src/orders/statusSyncWorker.ts
import { listInStates, transition, OrderState } from "./store";
import { fetchUpstoxOrderStatus } from "../brokers/upstox/UpstoxOrderStatus";
import { mapUpstoxStatus } from "../brokers/upstox/UpstoxStatusMapper";
import { applyLiveFill } from "../trading/livePositionStore";
import { onStrategyLiveFill } from "../strategies/liveFillHook";

function safeNum(x: any): number {
  const n = Number(x);
  return Number.isFinite(n) ? n : 0;
}

/**
 * Best-effort: derive filled qty/price from Upstox order details response.
 * If not present, falls back to normalized order.
 */
function extractFillFromUpstox(raw: any): { qty?: number; price?: number } {
  const d = raw?.data ?? raw;

  // Upstox responses vary; try common field names
  const avg =
    d?.average_price ??
    d?.avg_price ??
    d?.traded_price ??
    d?.price ??
    d?.order_price;

  const filledQty =
    d?.filled_quantity ??
    d?.filled_qty ??
    d?.filledQuantity ??
    d?.traded_quantity ??
    d?.traded_qty ??
    d?.quantity;

  const price = safeNum(avg);
  const qty = safeNum(filledQty);

  return {
    price: Number.isFinite(price) && price > 0 ? price : undefined,
    qty: Number.isFinite(qty) && qty > 0 ? qty : undefined,
  };
}

let RUNNING = false;

export function startStatusSyncWorker() {
  setInterval(async () => {
    // prevent overlapping runs if one cycle is slow
    if (RUNNING) return;
    RUNNING = true;

    try {
      const watchStates: OrderState[] = ["BROKER_ACK", "OPEN", "SENT_TO_BROKER"];
      const active = listInStates(watchStates).filter((o) => !!o.brokerOrderId);

      for (const o of active) {
        try {
          const statusRaw = await fetchUpstoxOrderStatus(o.brokerOrderId!);
          const qxStatus = mapUpstoxStatus(statusRaw);

          if (qxStatus === "OPEN") {
            if (o.state !== "OPEN") transition(o.orderId, "OPEN");
            continue;
          }

          if (qxStatus === "CANCELLED") {
            if (o.state !== "CANCELLED") transition(o.orderId, "CANCELLED");
            continue;
          }

          if (qxStatus === "REJECTED") {
            if (o.state !== "BROKER_REJECTED") transition(o.orderId, "BROKER_REJECTED");
            continue;
          }

          // ✅ IMPORTANT: mark FILLED exactly once + apply fills once
          if (qxStatus === "COMPLETE") {
            if (o.state === "FILLED") continue;

            // 1) transition FIRST so this order stops being polled
            transition(o.orderId, "FILLED");

            // 2) apply live fill bookkeeping (strategy + live position store)
            if (o.strategyId) {
              const side = String(o.normalized?.side ?? "BUY") as "BUY" | "SELL";

              const normQty = safeNum(o.normalized?.qty ?? 0);
              const normPrice = safeNum(o.normalized?.price ?? 0);
              const instrumentToken = String(o.normalized?.instrumentToken ?? "");

              const brokerFill = extractFillFromUpstox(statusRaw);
              const qty = brokerFill.qty ?? normQty;
              const price = brokerFill.price ?? normPrice;

              if (instrumentToken && qty > 0 && Number.isFinite(price) && price > 0) {
                applyLiveFill({
                  strategyId: o.strategyId,
                  instrumentToken,
                  side,
                  qty,
                  price,
                });

                onStrategyLiveFill({
                  strategyId: o.strategyId,
                  side,
                  ts: new Date().toISOString(),
                });
              }
            }

            continue;
          }

          // UNKNOWN => do nothing, keep watching
        } catch (e: any) {
          // IMPORTANT: do NOT mark FAILED on transient sync errors.
          // Keep the order in a watchable state; it will retry next tick.
          continue;
        }
      }
    } finally {
      RUNNING = false;
    }
  }, 2000);
}
