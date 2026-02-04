import Fastify from "fastify";
import cors from "@fastify/cors";
import formbody from "@fastify/formbody";

import { initPaperStore } from "./paper/paperStore";
import { initStrategyStore } from "./strategies/store";

// core routes
import { upstoxRoutes } from "./routes/upstox";
import { healthRoutes } from "./routes/health";

// execution + admin
import { orderRoutes } from "./routes/orders";
import { adminRoutes } from "./routes/admin";

// strategies
import { strategyRoutes } from "./routes/strategies";
import { strategySignalsRoutes } from "./routes/strategySignals";
import { runtimeRoutes } from "./routes/strategyRuntime";
import { strategyDebugRoutes } from "./routes/strategyDebug";
import { strategyHealthRoutes } from "./routes/strategyHealth";
import { strategyPerformanceRoutes } from "./routes/strategyPerformance";
import { strategyTimelineRoutes } from "./routes/strategyTimeline";

// paper + market + runner
import { paperRoutes } from "./routes/paper";
import { paperExplainRoutes } from "./routes/paperExplain";
import { paperAnalyticsRoutes } from "./routes/paperAnalytics";
import { devCandleRoutes } from "./routes/devCandle";
import { liveJournalRoutes } from "./routes/liveJournal";

// ✅ IMPORTANT: file must be src/routes/market.ts exporting marketRoutes
import { marketRoutes } from "./routes/market";

import { runnerRoutes } from "./routes/runner";
import { candleRoutes } from "./routes/candles";
import { portfolioPerformanceRoutes } from "./routes/portfolioPerformance";

// alerts + analytics + journal
import { alertsRoutes } from "./routes/alerts";
import { analyticsRoutes } from "./routes/analytics";
import { runnerHealthRoutes } from "./routes/runnerHealth";
import { paperDebugRoutes } from "./routes/paperDebug";
import { marketDebugRoutes } from "./routes/marketDebug";
import { journalRoutes } from "./routes/journal";
import { riskRoutes } from "./routes/risk";
import { dashboardRoutes } from "./routes/dashboard";

export async function buildApp() {
  // init persistent stores BEFORE server starts
  initPaperStore();
  initStrategyStore();

  const app = Fastify({ logger: true });

  await app.register(cors, { origin: true });
  await app.register(formbody);

  // core
  await app.register(upstoxRoutes);
  await app.register(healthRoutes);

  // execution + admin
  await app.register(orderRoutes);
  await app.register(adminRoutes);

  // strategies
  await app.register(strategyRoutes);
  await app.register(strategySignalsRoutes);
  await app.register(runtimeRoutes);
  await app.register(strategyDebugRoutes);
  await app.register(strategyHealthRoutes);
  await app.register(strategyPerformanceRoutes);
  await app.register(strategyTimelineRoutes);

  // paper + market + runner
  await app.register(paperRoutes);
  await app.register(paperExplainRoutes);
  await app.register(paperAnalyticsRoutes);
  await app.register(devCandleRoutes);
  await app.register(marketRoutes);
  await app.register(runnerRoutes);
  await app.register(candleRoutes);
  await app.register(portfolioPerformanceRoutes);
   await app.register(dashboardRoutes);

  // debug + analytics + journaling + alerts
  await app.register(marketDebugRoutes);
  await app.register(paperDebugRoutes);
  await app.register(analyticsRoutes);
  await app.register(runnerHealthRoutes);
  await app.register(alertsRoutes);
  await app.register(journalRoutes);
  await app.register(riskRoutes);
  await app.register(liveJournalRoutes);
 


  // env debug
  app.get("/debug/env", async () => {
    return {
      cwd: process.cwd(),
      PORT: process.env.PORT,
      UPSTOX_CLIENT_ID: process.env.UPSTOX_CLIENT_ID ? "SET" : "MISSING",
      UPSTOX_REDIRECT_URI: process.env.UPSTOX_REDIRECT_URI,
    };
  });

  return app;
   // -------------------------------
  // DEBUG: print all routes (dev only)
  // -------------------------------
  app.get("/debug/routes", async (_req, reply) => {
    reply.header("Content-Type", "text/plain; charset=utf-8");
    return app.printRoutes();
  });
}
