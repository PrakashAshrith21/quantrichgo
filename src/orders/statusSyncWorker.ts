import { listInStates, transition, OrderState } from "./store";
import { fetchUpstoxOrderStatus } from "../brokers/upstox/UpstoxOrderStatus";
import { mapUpstoxStatus } from "../brokers/upstox/UpstoxStatusMapper";
import { applyLiveFill } from "../trading/livePositionStore";
import { onStrategyLiveFill } from "../strategies/liveFillHook";

export function startStatusSyncWorker() {
  setInterval(async () => {
    const watchStates: OrderState[] = ["BROKER_ACK", "OPEN", "SENT_TO_BROKER"];
    const active = listInStates(watchStates).filter((o) => !!o.brokerOrderId);

    for (const o of active) {
      try {
        const status = await fetchUpstoxOrderStatus(o.brokerOrderId!);
        const qxStatus = mapUpstoxStatus(status);

        if (qxStatus === "OPEN") {
          transition(o.orderId, "OPEN");
          continue;
        }

        if (qxStatus === "CANCELLED") {
          transition(o.orderId, "CANCELLED");
          continue;
        }

        if (qxStatus === "COMPLETE") {
          transition(o.orderId, "FILLED");

          if (o.strategyId) {
            const side = String(o.normalized?.side ?? "BUY") as "BUY" | "SELL";
            const qty = Number(o.normalized?.qty ?? 0);
            const price = Number(o.normalized?.price ?? 0);
            const instrumentToken = String(o.normalized?.instrumentToken ?? "");

            if (instrumentToken && qty > 0 && Number.isFinite(price)) {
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

        if (qxStatus === "REJECTED") {
          transition(o.orderId, "BROKER_REJECTED");
          continue;
        }
      } catch (e: any) {
        try {
          transition(o.orderId, "FAILED", e?.message ?? "STATUS_SYNC_FAILED");
        } catch {}
      }
    }
  }, 2000);
}
