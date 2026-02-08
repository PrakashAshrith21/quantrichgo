// src/routes/live.ts

import { FastifyInstance } from "fastify";
import { ok } from "../http/response";
import { listLivePositions } from "../trading/livePositionStore";
import { listLiveTrades } from "../trading/liveTradeStore";
import { getPortfolioPerformance, getStrategyPerformance } from "../trading/mergedPerformance";

export async function liveRoutes(app: FastifyInstance) {
  // Positions
  app.get("/live/positions", async () => {
    return ok({
      ts: new Date().toISOString(),
      positions: listLivePositions(),
    });
  });

  // Trades (fills that became closed trades)
  app.get("/live/trades", async (req: any) => {
    const limit = Number(req.query?.limit ?? 50);
    const trades = listLiveTrades();
    return ok({
      ts: new Date().toISOString(),
      total: trades.length,
      trades: trades.slice(0, limit),
    });
  });

  // Performance (merged paper/live/all)
  app.get("/performance/portfolio", async (req: any) => {
    const mode = (req.query?.mode ?? "all") as "paper" | "live" | "all";
    return ok({
      ts: new Date().toISOString(),
      mode,
      performance: getPortfolioPerformance(mode),
    });
  });

  app.get("/performance/strategy/:strategyId", async (req: any) => {
    const strategyId = String(req.params.strategyId);
    const mode = (req.query?.mode ?? "all") as "paper" | "live" | "all";

    return ok({
      ts: new Date().toISOString(),
      strategyId,
      mode,
      performance: getStrategyPerformance(strategyId, mode),
    });
  });
}
