// src/routes/dashboard.ts

import { FastifyInstance } from "fastify";
import { ok } from "../http/response";

import { runnerStatus } from "../runner/runner";
import { listStrategies } from "../strategies/store";
import { listPaperTrades } from "../paper/paperStore";
import { listSignals } from "../strategies/signals";
import { listAlerts } from "../alerts/alertsStore";

import { listLivePositions } from "../trading/livePositionStore";
import { getPortfolioPerformance } from "../trading/mergedPerformance";

export async function dashboardRoutes(app: FastifyInstance) {
  app.get("/dashboard/summary", async (req: any) => {
    const limit = Number(req.query?.limit ?? 10);

    const allStrategies = listStrategies();
    const activeStrategies = allStrategies.filter((s) => s.enabled);

    const paperTrades = listPaperTrades();
    const strategiesSeenInTrades = Array.from(new Set(paperTrades.map((t) => t.strategyId)));

    const signals = listSignals().slice(0, limit);
    const alerts = listAlerts().slice(0, limit);

    // ✅ merged portfolio performance
    const portfolioAll = getPortfolioPerformance("all");
    const portfolioPaper = getPortfolioPerformance("paper");
    const portfolioLive = getPortfolioPerformance("live");

    return ok({
      ts: new Date().toISOString(),
      runner: runnerStatus(),
      strategies: activeStrategies,
      strategiesSeenInTrades,

      portfolio: {
        all: portfolioAll,
        paper: portfolioPaper,
        live: portfolioLive,
      },

      live: {
        positions: listLivePositions(),
      },

      paper: {
        recentTrades: paperTrades.slice(0, limit),
      },

      signals,
      alerts,
    });
  });
}
