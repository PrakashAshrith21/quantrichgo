// src/routes/portfolioPerformance.ts
import { FastifyInstance } from "fastify";
import { ok } from "../http/response";
import { getPortfolioPerformance } from "../trading/mergedPerformance";

export async function portfolioPerformanceRoutes(app: FastifyInstance) {
  app.get("/portfolio/performance", async (req: any) => {
    const modeRaw = String(req.query?.mode ?? "all").toLowerCase();
    const mode = (modeRaw === "paper" || modeRaw === "live" || modeRaw === "all"
      ? modeRaw
      : "all") as "paper" | "live" | "all";

    const perf = getPortfolioPerformance(mode);

    return ok({
      mode,
      portfolio: perf.portfolioSummary,
      curve: perf.curve,
      perStrategy: perf.perStrategy.map((s) => ({
        strategyId: s.strategyId,
        summary: s.summary,
      })),
    });
  });
}
