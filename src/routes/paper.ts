import { FastifyInstance } from "fastify";
import { ok, fail } from "../http/response";
import { listPaperPositions, listPaperTrades } from "../paper/paperStore";
import { pnlSummary } from "../paper/pnl";

export async function paperRoutes(app: FastifyInstance) {
  // trades (optional filter)
  app.get("/paper/trades", async (req: any) => {
    const strategyId = req.query?.strategyId ? String(req.query.strategyId) : null;
    const trades = listPaperTrades();

    if (!strategyId) return ok(trades);

    return ok(trades.filter(t => t.strategyId === strategyId));
  });

  // positions
  app.get("/paper/positions", async () => ok(listPaperPositions()));

  // pnl summary (optional filter)
  app.get("/paper/pnl", async (req: any, reply) => {
    const strategyId = req.query?.strategyId ? String(req.query.strategyId) : undefined;

    try {
      return ok(pnlSummary(strategyId));
    } catch (e: any) {
      return reply.code(400).send(fail("PNL_FAILED", e?.message ?? "Failed"));
    }
  });
}
