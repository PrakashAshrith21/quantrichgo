// src/routes/adminEmergency.ts
import { FastifyInstance } from "fastify";
import { ok } from "../http/response";
import { requireAdmin } from "../security/adminGuard";
import { getKillSwitch, enableKillSwitch, disableKillSwitch } from "../risk/killSwitch";
import { upstoxCancelAllOpenOrders, upstoxExitAllPositions } from "../brokers/upstox/UpstoxEmergency";

export async function adminEmergencyRoutes(app: FastifyInstance) {
  // status
  app.get("/admin/kill-switch", async (req: any) => {
    requireAdmin(req);
    return ok({ ts: new Date().toISOString(), killSwitch: getKillSwitch() });
  });

  // enable
  app.post("/admin/kill-switch/enable", async (req: any) => {
    requireAdmin(req);
    const reason = String(req.body?.reason ?? "").trim();
    const enabledBy = "ADMIN";
    const s = enableKillSwitch({ reason, enabledBy });
    return ok({ ts: new Date().toISOString(), killSwitch: s });
  });

  // disable
  app.post("/admin/kill-switch/disable", async (req: any) => {
    requireAdmin(req);
    const enabledBy = "ADMIN";
    const s = disableKillSwitch({ enabledBy });
    return ok({ ts: new Date().toISOString(), killSwitch: s });
  });

  /**
   * Emergency flatten:
   * 1) Enable kill switch (always)
   * 2) Cancel all open orders
   * 3) Exit all positions
   */
  app.post("/admin/emergency/flatten", async (req: any) => {
    requireAdmin(req);

    const reason = String(req.body?.reason ?? "Emergency flatten").trim();
    enableKillSwitch({ reason, enabledBy: "ADMIN" });

    const out: any = {
      ts: new Date().toISOString(),
      killSwitch: getKillSwitch(),
      broker: "UPSTOX",
      cancelAll: null,
      exitAll: null,
    };

    // Cancel all open orders (best-effort)
    try {
      out.cancelAll = await upstoxCancelAllOpenOrders();
    } catch (e: any) {
      out.cancelAll = { error: true, message: e?.message ?? String(e), details: e?.details };
    }

    // Exit all positions (best-effort)
    try {
      out.exitAll = await upstoxExitAllPositions();
    } catch (e: any) {
      out.exitAll = { error: true, message: e?.message ?? String(e), details: e?.details };
    }

    return ok(out);
  });
}
