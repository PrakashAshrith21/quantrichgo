// src/app.ts
import Fastify from "fastify";
import cors from "@fastify/cors";
import formbody from "@fastify/formbody";

import { uiRoutes } from "./routes/ui";
import { uiLiveDashboardRoutes } from "./routes/uiLiveDashboard";

import { liveTimelineStreamRoutes } from "./routes/liveTimelineStream";
import { liveTimelineRoutes } from "./routes/liveTimeline";
import { liveDashboardRoutes } from "./routes/liveDashboard";
import { initUpstoxInstrumentsBFO } from "./brokers/upstox/UpstoxInstrumentsBFO";
import { beastMonRoutes } from "./routes/beastMon";
import { initBeastStore } from "./strategies/beastMon/beastStore";

import { adminCircuitBreakerRoutes } from "./routes/adminCircuitBreaker";
import { adminEmergencyRoutes } from "./routes/adminEmergency";
import { reconcileRoutes } from "./routes/reconcile";
import { initLiveTradeStore } from "./trading/liveTradeStore";
import { liveRoutes } from "./routes/live";
import { debugRoutes } from "./routes/debugRoutes";
import { initPaperStore } from "./paper/paperStore";
import { initStrategyStore } from "./strategies/store";
import { strategyDrawdownBreakerRoutes } from "./routes/strategyDrawdownBreaker";

// core routes
import { upstoxRoutes } from "./routes/upstox";
import { healthRoutes } from "./routes/health";

// execution + admin
import { orderRoutes } from "./routes/orders";
import { adminRoutes } from "./routes/admin";
import { adminReconcileRoutes } from "./routes/adminReconcile";
import { adminUpstoxTokenRoutes } from "./routes/adminUpstoxToken";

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
import { backtestRoutes } from "./routes/backtest";

export async function buildApp() {
  const app = Fastify({ logger: true });

  // init stores early (no network)
  initBeastStore();
  initPaperStore();
  initStrategyStore();
  initLiveTradeStore();

  // init instruments async AFTER logger exists
  initUpstoxInstrumentsBFO().then(
    (r) => app.log.info({ r }, "BFO instruments loaded"),
    (e) => app.log.error({ e }, "BFO instruments load failed")
  );

  await app.register(cors, { origin: true });
  await app.register(formbody);

  // core
  await app.register(upstoxRoutes);
  await app.register(healthRoutes);

  // execution + admin
  await app.register(orderRoutes);
  await app.register(adminRoutes);
  await app.register(reconcileRoutes);
  await app.register(adminReconcileRoutes);
  await app.register(adminUpstoxTokenRoutes);
  await app.register(adminEmergencyRoutes);
  await app.register(adminCircuitBreakerRoutes);
  await app.register(strategyDrawdownBreakerRoutes);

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
  await app.register(debugRoutes);
  await app.register(backtestRoutes);

  // live + beast + dashboards + timeline + UI
  await app.register(liveRoutes);
  await app.register(beastMonRoutes);
  await app.register(liveDashboardRoutes);
  await app.register(liveTimelineRoutes);
  await app.register(liveTimelineStreamRoutes);
  await app.register(uiLiveDashboardRoutes);
  await app.register(uiRoutes);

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
}
