// src/routes/reconcile.ts
import { FastifyInstance } from "fastify";
import { ok } from "../http/response";
import { reconcileBrokerPositionsOnStartup } from "../trading/reconcileBrokerPositionsOnStartup";
import { fetchUpstoxShortTermPositions } from "../brokers/upstox/UpstoxPositions";

function safeBool(x: any): boolean {
  const s = String(x ?? "").toLowerCase().trim();
  return s === "true" || s === "1" || s === "yes";
}

export async function reconcileRoutes(app: FastifyInstance) {
  /**
   * POST /admin/reconcile/broker-positions?dryRun=true
   */
  app.post("/admin/reconcile/broker-positions", async (req: any) => {
    const dryRun = safeBool(req.query?.dryRun);

    if (dryRun) {
      const brokerPositions = await fetchUpstoxShortTermPositions();

      const snapshot = brokerPositions
        .filter((p) => Number.isFinite(p.qty) && p.qty !== 0)
        .map((p) => ({
          instrumentToken: String(p.instrumentToken),
          qty: Number(p.qty),
          avgPrice: Number(p.avgPrice),
          entryTs: new Date().toISOString(),
        }));

      return ok({
        ts: new Date().toISOString(),
        dryRun: true,
        total: brokerPositions.length,
        active: snapshot.length,
        preview: snapshot.slice(0, 20),
      });
    }

    const result = await reconcileBrokerPositionsOnStartup();

    return ok({
      ts: new Date().toISOString(),
      dryRun: false,
      result,
    });
  });

  /**
   * Debug: show raw broker positions mapped output (limit 20)
   * GET /admin/reconcile/broker-positions/raw
   */
  app.get("/admin/reconcile/broker-positions/raw", async () => {
    const brokerPositions = await fetchUpstoxShortTermPositions();
    return ok({
      ts: new Date().toISOString(),
      total: brokerPositions.length,
      positions: brokerPositions.slice(0, 20),
    });
  });
}
