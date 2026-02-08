// src/routes/adminReconcile.ts
import { FastifyInstance } from "fastify";
import { ok } from "../http/response";
import { requireAdmin } from "../security/adminGuard";
import { reconcileBrokerSnapshot } from "../trading/reconcileBrokerSnapshot";
import { getBrokerSnapshot } from "../trading/brokerSnapshotStore";

export async function adminReconcileRoutes(app: FastifyInstance) {
  // Trigger reconcile
  app.post("/admin/reconcile/broker-snapshot", async (req: any) => {
    requireAdmin(req);
    const result = await reconcileBrokerSnapshot();
    return ok({ ts: new Date().toISOString(), result });
  });

  // Read current snapshot
  app.get("/admin/reconcile/broker-snapshot", async (req: any) => {
    requireAdmin(req);
    return ok({ ts: new Date().toISOString(), snapshot: getBrokerSnapshot() });
  });
}
