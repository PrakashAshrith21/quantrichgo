// src/orders/statusSyncWorker.ts
import { listInStates, transition, OrderState } from "./store";
import { fetchUpstoxOrderStatus } from "../brokers/upstox/UpstoxOrderStatus";
import { mapUpstoxStatus } from "../brokers/upstox/UpstoxStatusMapper";
import { applyLiveFill } from "../trading/livePositionStore";
import { onStrategyLiveFill } from "../strategies/liveFillHook";
import { addAppliedDelta, clearAppliedQty, getAppliedQty } from "./fillLedger";

function safeNum(x: any): number {
  const n = Number(x);
  return Number.isFinite(n) ? n : 0;
}

/**
 * Extract total filled qty + average price.
 * IMPORTANT: filledQtyTotal MUST represent "total filled so far", not requested quantity.
 */
function extractFillFromUpstox(raw: any): { filledQtyTotal?: number; avgPrice?: number } {
  const d = raw?.data ?? raw;
  const row = Array.isArray(d) ? d?.[0] : d;

  const avg =
    row?.average_price ??
    row?.avg_price ??
    row?.traded_price ??
    row?.averagePrice ??
    row?.price;

  const filledQty =
    row?.filled_quantity ??
    row?.filled_qty ??
    row?.filledQuantity ??
    row?.traded_quantity ??
    row?.traded_qty ??
    row?.tradedQuantity;

  const avgPrice = safeNum(avg);
  const filledQtyTotal = safeNum(filledQty);

  return {
    avgPrice: avgPrice > 0 ? avgPrice : undefined,
    filledQtyTotal: filledQtyTotal > 0 ? filledQtyTotal : undefined,
  };
}

let RUNNING = false;

export function startStatusSyncWorker() {
  setInterval(async () => {
    if (RUNNING) return;
    RUNNING = true;

    try {
      const watchStates: OrderState[] = ["BROKER_ACK", "OPEN", "SENT_TO_BROKER"];
      const active = listInStates(watchStates).filter((o) => !!o.brokerOrderId);

      for (const o of active) {
        try {
          const statusRaw = await fetchUpstoxOrderStatus(o.brokerOrderId!);
          const qxStatus = mapUpstoxStatus(statusRaw);

          // 1) terminal states => transition + clear ledger record
          if (qxStatus === "CANCELLED") {
            if (o.state !== "CANCELLED") transition(o.orderId, "CANCELLED");
            clearAppliedQty(o.orderId);
            continue;
          }

          if (qxStatus === "REJECTED") {
            if (o.state !== "BROKER_REJECTED") transition(o.orderId, "BROKER_REJECTED");
            clearAppliedQty(o.orderId);
            continue;
          }

          // 2) OPEN-ish
          if (qxStatus === "OPEN") {
            if (o.state !== "OPEN") transition(o.orderId, "OPEN");
            // do not continue; partial fills can happen while OPEN
          }

          // 3) apply fill DELTA (partial fill + restart-safe idempotency)
          if (o.strategyId) {
            const side = String(o.normalized?.side ?? "BUY") as "BUY" | "SELL";
            const instrumentToken = String(o.normalized?.instrumentToken ?? "");
            const normQty = safeNum(o.normalized?.qty ?? 0);

            const brokerFill = extractFillFromUpstox(statusRaw);
            const filledTotal = brokerFill.filledQtyTotal;
            const avgPrice = brokerFill.avgPrice;

            if (instrumentToken && filledTotal && avgPrice) {
              // clamp to requested qty if available (defensive)
              const total = normQty > 0 ? Math.min(filledTotal, normQty) : filledTotal;

              const applied = getAppliedQty(o.orderId);
              const delta = total - applied;

              if (delta > 0) {
                // apply to position store (single source of live qty)
                applyLiveFill({
                  strategyId: o.strategyId,
                  instrumentToken,
                  side,
                  qty: delta,
                  price: avgPrice,
                });

                // persist applied delta (restart safe)
                addAppliedDelta(o.orderId, delta, o.brokerOrderId);

                // strategy notification
                try {
                  onStrategyLiveFill({
                    strategyId: o.strategyId,
                    side,
                    ts: new Date().toISOString(),
                  } as any);
                } catch {
                  // never break fill accounting
                }
              }
            }
          }

          // 4) COMPLETE => mark FILLED (and clear ledger entry to avoid growth)
          if (qxStatus === "COMPLETE") {
            if (o.state !== "FILLED") transition(o.orderId, "FILLED");
            clearAppliedQty(o.orderId);
            continue;
          }

          // UNKNOWN => keep watching
        } catch {
          // transient error => ignore; retry next tick
          continue;
        }
      }
    } finally {
      RUNNING = false;
    }
  }, 2000);
}
