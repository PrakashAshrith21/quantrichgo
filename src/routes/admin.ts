import { riskConfig } from "../orders/riskConfig";
import { getDailyState } from "../orders/riskState";
import { liveTradingConfig } from "../orders/liveTradingConfig";
import { FastifyInstance } from "fastify";
import { executionConfig } from "../orders/executionConfig";
import { getOrder, transition } from "../orders/store";
import { ok, fail } from "../http/response";

export async function adminRoutes(app: FastifyInstance) {
  // TEMP V1: No auth yet (we will add API key soon)
  app.get("/admin/execution/status", async () => {
    return ok({ enabled: executionConfig.enabled });
  });

  app.post("/admin/execution/enable", async () => {
    executionConfig.enabled = true;
    return ok({ enabled: executionConfig.enabled });
  });

  app.post("/admin/execution/disable", async () => {
    executionConfig.enabled = false;
    return ok({ enabled: executionConfig.enabled });
  });

  // Requeue a failed order
  app.post("/admin/orders/:orderId/requeue", async (req: any, reply) => {
    const orderId = String(req.params.orderId);
    const o = getOrder(orderId);
    if (!o) return reply.code(404).send(fail("ORDER_NOT_FOUND", "No such order"));

    transition(orderId, "QUEUED", "ADMIN_REQUEUED");
    return ok(getOrder(orderId));
  });
  app.get("/admin/live/status", async () => {
  return ok({ enabled: liveTradingConfig.enabled });
});

app.post("/admin/live/enable", async (req: any, reply) => {
  const code = String(req.body?.code ?? "");
  if (!process.env.LIVE_ENABLE_CODE) {
    return reply.code(500).send(fail("LIVE_ENABLE_CODE_MISSING", "Set LIVE_ENABLE_CODE in .env"));
  }
  if (code !== process.env.LIVE_ENABLE_CODE) {
    return reply.code(403).send(fail("BAD_ENABLE_CODE", "Wrong enable code"));
  }

  liveTradingConfig.enabled = true;
  return ok({ enabled: liveTradingConfig.enabled });
});

app.post("/admin/live/disable", async () => {
  liveTradingConfig.enabled = false;
  return ok({ enabled: liveTradingConfig.enabled });
});
  // ✅ Risk status
  app.get("/admin/risk/status", async () => {
    return ok({
      config: riskConfig,
      daily: getDailyState(),
    });
  });

  // ✅ Toggle kill switch
  app.post("/admin/risk/kill/on", async () => {
    riskConfig.killSwitch = true;
    return ok({ killSwitch: riskConfig.killSwitch });
  });

  app.post("/admin/risk/kill/off", async () => {
    riskConfig.killSwitch = false;
    return ok({ killSwitch: riskConfig.killSwitch });
  });

  // ✅ Update risk limits live (optional)
  app.post("/admin/risk/set", async (req: any, reply) => {
    const body = req.body ?? {};
    // only allow known fields
    if (body.maxDailyOrders != null) riskConfig.maxDailyOrders = Number(body.maxDailyOrders);
    if (body.maxDailyNotional != null) riskConfig.maxDailyNotional = Number(body.maxDailyNotional);
    if (body.maxOrderNotional != null) riskConfig.maxOrderNotional = Number(body.maxOrderNotional);

    if (body.allowedInstruments != null) {
      if (!Array.isArray(body.allowedInstruments)) {
        return reply.code(400).send(fail("BAD_ALLOWED_INSTRUMENTS", "allowedInstruments must be array"));
      }
      riskConfig.allowedInstruments = body.allowedInstruments.map(String);
    }

    return ok({ config: riskConfig });
  });
}
