import { FastifyInstance } from "fastify";
import { ok } from "../http/response";

import { runnerStatus } from "../runner/runner";
import { listStrategies } from "../strategies/store";
import { listPaperTrades } from "../paper/paperStore";
import { buildPortfolioPerformance } from "../paper/portfolioPerformance";
import { listSignals } from "../strategies/signals";
import { listAlerts } from "../alerts/alertsStore";

export async function dashboardRoutes(app: FastifyInstance) {
  app.get("/dashboard/summary", async (req: any) => {
    const limit = Number(req.query?.limit ?? 10);

    // ---- strategies ----
    const allStrategies = listStrategies();
    const activeStrategies = allStrategies.filter((s) => s.enabled);

    // ---- paper trades ----
    const trades = listPaperTrades();

    // unique strategyIds seen in trades
    const strategiesSeenInTrades = Array.from(
      new Set(trades.map((t) => t.strategyId))
    );

    // ---- portfolio ----
    const portfolio = buildPortfolioPerformance(trades);

    // ---- signals / alerts ----
    const signals = listSignals().slice(0, limit);
    const alerts = listAlerts().slice(0, limit);

    return ok({
      ts: new Date().toISOString(),

      runner: runnerStatus(),

      // ✅ only ENABLED strategies (for UI)
      strategies: activeStrategies,

      // ✅ debug / reconciliation helper
      strategiesSeenInTrades,

      portfolio,

      paper: {
        recentTrades: trades.slice(0, limit),
      },

      signals,
      alerts,
    });
  });
}
