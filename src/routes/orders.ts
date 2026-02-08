import { FastifyInstance } from "fastify";
import crypto from "crypto";

import { ok, fail } from "../http/response";

import { validateOrder } from "../orders/validate";
import { riskCheck } from "../orders/riskGate";

import { assertBreakerAllowed } from "../orders/circuitBreakerGate";
import { assertKillSwitchAllowed } from "../orders/killSwitchGate";
import { createOrder, transition, getOrder, listOrders } from "../orders/store";

import { cancelUpstoxOrder } from "../brokers/upstox/UpstoxCancel";
import { fetchUpstoxOrderStatus } from "../brokers/upstox/UpstoxOrderStatus";

export async function orderRoutes(app: FastifyInstance) {
  app.get("/orders", async () => ok(listOrders()));

  app.get("/orders/:orderId", async (req: any, reply) => {
    const orderId = String(req.params.orderId);
    const o = getOrder(orderId);
    if (!o) return reply.code(404).send(fail("ORDER_NOT_FOUND", "No such order"));
    return ok(o);
  });

  // ✅ PREVIEW is SAFE: do NOT block it with kill switch
  app.post("/orders/preview", async (req: any, reply) => {
    try {
      const normalized = validateOrder(req.body);
      const risk = riskCheck(normalized);

      return ok({
        normalized,
        warnings: risk.warnings,
        risk: { passed: risk.passed, reasons: risk.reasons },
      });
    } catch (e: any) {
      return reply.code(400).send(fail("ORDER_PREVIEW_FAILED", e?.message ?? "Invalid order"));
    }
  });

  // ✅ LIVE PLACE -> QUEUED for Executor (MUST be blocked by kill switch)
  app.post("/orders/place", async (req: any, reply) => {
    try {
      // ✅ Kill switch hard gate: block ALL live placements
      assertBreakerAllowed();
      assertKillSwitchAllowed();

      const strategyId = req.body?.strategyId ? String(req.body.strategyId) : undefined;

      const normalized = validateOrder(req.body);
      const risk = riskCheck(normalized);

      const orderId = "ord_" + crypto.randomBytes(8).toString("hex");

      createOrder(orderId, normalized, strategyId);
      transition(orderId, "VALIDATED");

      if (!risk.passed) {
        transition(orderId, "RISK_REJECTED", risk.reasons.join(", "));
        return reply
          .code(403)
          .send(fail("RISK_REJECTED", `Order blocked: ${risk.reasons.join(", ")}`));
      }

      transition(orderId, "RISK_PASSED");
      transition(orderId, "ACCEPTED");
      transition(orderId, "QUEUED", "LIVE_PLACE_REQUESTED");

      return ok(getOrder(orderId));
    } catch (e: any) {
      // ✅ preserve thrown status codes (e.g., 423 from kill switch)
      const status = Number(e?.statusCode ?? 400);
      return reply.code(status).send(fail("ORDER_PLACE_FAILED", e?.message ?? "Invalid order"));
    }
  });

  // ✅ DRY RUN is SAFE: allow even when kill switch enabled
  app.post("/orders/dry-run", async (req: any, reply) => {
    try {
      const strategyId = req.body?.strategyId ? String(req.body.strategyId) : undefined;

      const normalized = validateOrder(req.body);
      const risk = riskCheck(normalized);

      const orderId = "ord_" + crypto.randomBytes(8).toString("hex");

      createOrder(orderId, normalized, strategyId);
      transition(orderId, "VALIDATED");

      if (!risk.passed) {
        transition(orderId, "RISK_REJECTED", risk.reasons.join(", "));
        return reply
          .code(403)
          .send(fail("RISK_REJECTED", `Order blocked: ${risk.reasons.join(", ")}`));
      }

      transition(orderId, "RISK_PASSED");
      transition(orderId, "ACCEPTED");
      transition(orderId, "QUEUED", "DRY_RUN_ONLY_NO_BROKER_SEND");

      return ok({
        orderId,
        status: "DRY_RUN_ACCEPTED",
        normalized,
        createdAt: new Date().toISOString(),
      });
    } catch (e: any) {
      return reply.code(400).send(fail("ORDER_DRYRUN_FAILED", e?.message ?? "Invalid order"));
    }
  });

  app.get("/orders/:orderId/sync", async (req: any, reply) => {
    const orderId = String(req.params.orderId);
    const o = getOrder(orderId);

    if (!o || !o.brokerOrderId) {
      return reply.code(404).send(fail("NO_BROKER_ORDER", "Order not placed"));
    }

    try {
      const status = await fetchUpstoxOrderStatus(o.brokerOrderId);
      return ok({ broker: status });
    } catch (e: any) {
      return reply.code(400).send(fail("BROKER_STATUS_FAILED", e?.message ?? "Failed"));
    }
  });

  // ✅ Cancel is RISK-REDUCING: allow even when kill switch is ON
  app.post("/orders/:orderId/cancel", async (req: any, reply) => {
    const orderId = String(req.params.orderId);
    const o = getOrder(orderId);

    if (!o || !o.brokerOrderId) {
      return reply.code(404).send(fail("NO_BROKER_ORDER", "Order not placed"));
    }

    try {
      transition(orderId, "CANCEL_REQUESTED");

      const result = await cancelUpstoxOrder(o.brokerOrderId);
      return ok({ cancelResult: result });
    } catch (e: any) {
      transition(orderId, "CANCEL_FAILED", e?.message ?? "CANCEL_FAILED");
      return reply.code(400).send(fail("CANCEL_FAILED", e?.message ?? "Failed"));
    }
  });
}
