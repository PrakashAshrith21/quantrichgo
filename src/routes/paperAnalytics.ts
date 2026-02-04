import { FastifyInstance } from "fastify";
import { ok, fail } from "../http/response";
import { listPaperPositions } from "../paper/paperStore";
import { equityCurve, maxDrawdown, winLossStats } from "../paper/analytics";

export async function paperAnalyticsRoutes(app: FastifyInstance) {
  // 1) Equity curve points only (oldest->newest)
  app.get("/paper/equity", async (req: any, reply) => {
    try {
      const strategyId = req.query?.strategyId ? String(req.query.strategyId) : undefined;
      return ok(equityCurve(strategyId));
    } catch (e: any) {
      return reply.code(400).send(fail("PAPER_EQUITY_FAILED", e?.message ?? "Failed"));
    }
  });

  // 2) Metrics table (quick summary)
  app.get("/paper/metrics", async (req: any, reply) => {
    try {
      const strategyId = req.query?.strategyId ? String(req.query.strategyId) : undefined;

      const points = equityCurve(strategyId);
      const dd = maxDrawdown(points);
      const stats = winLossStats(strategyId);

      const positions = listPaperPositions().filter(
        (p) => !strategyId || p.strategyId === strategyId
      );

      const unrealized = positions.reduce((sum, p) => sum + (Number(p.unrealizedPnl) || 0), 0);
      const realized = points.length ? points[points.length - 1].equity : 0;

      return ok({
        strategyId: strategyId ?? "ALL",
        realizedPnl: Number(realized.toFixed(2)),
        unrealizedPnl: Number(unrealized.toFixed(2)),
        maxDrawdown: dd,
        openPositions: positions.length,
        ...stats,
      });
    } catch (e: any) {
      return reply.code(400).send(fail("PAPER_METRICS_FAILED", e?.message ?? "Failed"));
    }
  });
}
