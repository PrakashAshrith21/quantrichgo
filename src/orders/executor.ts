import { listByState, transition } from "./store";
import { placeUpstoxOrder } from "../brokers/upstox/UpstoxOrders";
import { liveTradingConfig } from "./liveTradingConfig";

export type ExecutionConfig = {
  enabled: boolean;
};

let STARTED = false;
let TICKING = false;

export function startExecutor(cfg: ExecutionConfig) {
  if (STARTED) {
    console.log("[executor] already started - skipping second start");
    return;
  }
  STARTED = true;

  console.log("[executor] started ✅ interval=1000ms");

  setInterval(async () => {
    if (TICKING) return;
    TICKING = true;

    try {
      const queued = listByState("QUEUED");

      // ✅ ALWAYS print heartbeat so you know executor is alive
      console.log(
        `[executor] tick queued=${queued.length} execEnabled=${cfg.enabled} liveEnabled=${liveTradingConfig.enabled} at=${new Date().toISOString()}`
      );

      for (const o of queued) {
        // Execution master switch
        if (!cfg.enabled) {
          // keep queued
          continue;
        }

        // Live trading lock
        if (!liveTradingConfig.enabled) {
          // keep queued
          continue;
        }

        try {
          transition(o.orderId, "SENT_TO_BROKER");

          const result = await placeUpstoxOrder(o.normalized);

          const brokerOrderId =
            result?.data?.order_id ||
            result?.data?.orderId ||
            result?.order_id ||
            "UNKNOWN";

          transition(o.orderId, "BROKER_ACK", "BROKER_ACK", brokerOrderId);
        } catch (e: any) {
          const status = e?.response?.status;
          const body =
            e?.response?.data != null ? JSON.stringify(e.response.data) : undefined;
          const msg = body ?? e?.message ?? "EXECUTOR_ERROR";

          transition(o.orderId, "FAILED", `BROKER_ERROR_${status ?? "NA"}: ${msg}`);
        }
      }
    } catch (e: any) {
      console.log("[executor] tick failed:", e?.message ?? e);
    } finally {
      TICKING = false;
    }
  }, 1000);
}
