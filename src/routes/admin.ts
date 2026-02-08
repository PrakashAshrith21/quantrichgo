// src/routes/admin.ts
import { FastifyInstance } from "fastify";

import { riskConfig } from "../orders/riskConfig";
import { getDailyState } from "../orders/riskState";
import { liveTradingConfig } from "../orders/liveTradingConfig";
import { executionConfig } from "../orders/executionConfig";

import { getOrder, transition } from "../orders/store";
import { ok, fail } from "../http/response";

import { enableKillSwitch, getKillSwitch } from "../risk/killSwitch";
import { emergencyFlattenAll } from "../trading/emergencyFlatten";

function requireAdmin(req: any) {
  const want = String(process.env.ADMIN_API_KEY ?? "").trim();
  if (!want) {
    const e: any = new Error("ADMIN_API_KEY missing in .env");
    e.statusCode = 500;
    throw e;
  }

  const got = String(req.headers?.["x-admin-key"] ?? "").trim();
  if (!got || got !== want) {
    const e: any = new Error("Unauthorized");
    e.statusCode = 401;
    throw e;
  }
}

export async function adminRoutes(app: FastifyInstance) {
  // ---------------- EXECUTION ----------------
  app.get("/admin/execution/status", async () => ok({ enabled: executionConfig.enabled }));

  app.post("/admin/execution/enable", async (req: any, reply) => {
    try {
      requireAdmin(req);
      executionConfig.enabled = true;
      return ok({ enabled: executionConfig.enabled });
    } catch (e: any) {
      return reply.code(Number(e?.statusCode ?? 401)).send(fail("UNAUTHORIZED", e?.message ?? "Unauthorized"));
    }
  });

  app.post("/admin/execution/disable", async (req: any, reply) => {
    try {
      requireAdmin(req);
      executionConfig.enabled = false;
      return ok({ enabled: executionConfig.enabled });
    } catch (e: any) {
      return reply.code(Number(e?.statusCode ?? 401)).send(fail("UNAUTHORIZED", e?.message ?? "Unauthorized"));
    }
  });

  // Requeue a failed order
  app.post("/admin/orders/:orderId/requeue", async (req: any, reply) => {
    try {
      requireAdmin(req);

      const orderId = String(req.params.orderId);
      const o = getOrder(orderId);
      if (!o) return reply.code(404).send(fail("ORDER_NOT_FOUND", "No such order"));

      transition(orderId, "QUEUED", "ADMIN_REQUEUED");
      return ok(getOrder(orderId));
    } catch (e: any) {
      return reply.code(Number(e?.statusCode ?? 401)).send(fail("UNAUTHORIZED", e?.message ?? "Unauthorized"));
    }
  });

  // ---------------- LIVE TRADING ----------------
  app.get("/admin/live/status", async () => ok({ enabled: liveTradingConfig.enabled }));

  app.post("/admin/live/enable", async (req: any, reply) => {
    try {
      requireAdmin(req);

      const code = String(req.body?.code ?? "");
      if (!process.env.LIVE_ENABLE_CODE) {
        return reply.code(500).send(fail("LIVE_ENABLE_CODE_MISSING", "Set LIVE_ENABLE_CODE in .env"));
      }
      if (code !== process.env.LIVE_ENABLE_CODE) {
        return reply.code(403).send(fail("BAD_ENABLE_CODE", "Wrong enable code"));
      }

      liveTradingConfig.enabled = true;
      return ok({ enabled: liveTradingConfig.enabled });
    } catch (e: any) {
      return reply.code(Number(e?.statusCode ?? 401)).send(fail("UNAUTHORIZED", e?.message ?? "Unauthorized"));
    }
  });

  app.post("/admin/live/disable", async (req: any, reply) => {
    try {
      requireAdmin(req);
      liveTradingConfig.enabled = false;
      return ok({ enabled: liveTradingConfig.enabled });
    } catch (e: any) {
      return reply.code(Number(e?.statusCode ?? 401)).send(fail("UNAUTHORIZED", e?.message ?? "Unauthorized"));
    }
  });

  // ---------------- RISK ----------------
  app.get("/admin/risk/status", async () => {
    return ok({
      config: riskConfig,
      daily: getDailyState(),
      killSwitch: getKillSwitch(), // status only (route lives elsewhere)
    });
  });

  // Keep your old v1 kill toggles (riskConfig.killSwitch)
  app.post("/admin/risk/kill/on", async (req: any, reply) => {
    try {
      requireAdmin(req);
      riskConfig.killSwitch = true;
      return ok({ killSwitch: riskConfig.killSwitch });
    } catch (e: any) {
      return reply.code(Number(e?.statusCode ?? 401)).send(fail("UNAUTHORIZED", e?.message ?? "Unauthorized"));
    }
  });

  app.post("/admin/risk/kill/off", async (req: any, reply) => {
    try {
      requireAdmin(req);
      riskConfig.killSwitch = false;
      return ok({ killSwitch: riskConfig.killSwitch });
    } catch (e: any) {
      return reply.code(Number(e?.statusCode ?? 401)).send(fail("UNAUTHORIZED", e?.message ?? "Unauthorized"));
    }
  });

  // ✅ Update risk limits live (optional)
  app.post("/admin/risk/set", async (req: any, reply) => {
    try {
      requireAdmin(req);

      const body = req.body ?? {};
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
    } catch (e: any) {
      return reply.code(Number(e?.statusCode ?? 401)).send(fail("UNAUTHORIZED", e?.message ?? "Unauthorized"));
    }
  });

  // ---------------- EMERGENCY FLATTEN ----------------
  app.post("/admin/flatten/preview", async (req: any, reply) => {
    try {
      requireAdmin(req);
      const plan = await emergencyFlattenAll({ dryRun: true, reason: String(req.body?.reason ?? "") });
      return ok({ ts: new Date().toISOString(), plan });
    } catch (e: any) {
      return reply.code(Number(e?.statusCode ?? 400)).send(fail("FLATTEN_PREVIEW_FAILED", e?.message ?? "Failed"));
    }
  });

  app.post("/admin/flatten/execute", async (req: any, reply) => {
    try {
      requireAdmin(req);

      const reason = String(req.body?.reason ?? "EMERGENCY_FLATTEN");

      // 1) enable kill switch first
      enableKillSwitch({ reason, enabledBy: "ADMIN" });

      // 2) flatten
      const result = await emergencyFlattenAll({ dryRun: false, reason });

      return ok({ ts: new Date().toISOString(), result });
    } catch (e: any) {
      return reply.code(Number(e?.statusCode ?? 400)).send(fail("FLATTEN_EXEC_FAILED", e?.message ?? "Failed"));
    }
  });
}
