import { FastifyInstance } from "fastify";
import { ok } from "../http/response";
import { getStrategyPerformance } from "../trading/mergedPerformance";

export async function strategyPerformanceRoutes(app: FastifyInstance) {
  app.get("/strategies/:id/performance", async (req: any) => {
    const strategyId = String(req.params.id);
    const mode = (req.query?.mode ?? "all") as "paper" | "live" | "all";

    const perf = getStrategyPerformance(strategyId, mode);

    return ok({
      strategyId,
      summary: perf.summary,
      curve: perf.curve,
      trips: perf.trips,
    });
  });
}
