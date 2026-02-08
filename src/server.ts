// src/server.ts
import path from "path";
import dotenv from "dotenv";

// ✅ Load .env first (before importing modules that read process.env)
dotenv.config({ path: path.join(process.cwd(), ".env") });

import { buildApp } from "./app";
import { env } from "./config/env";

import { initStrategyDrawdownBreaker } from "./risk/strategyDrawdownBreaker";
import { initCircuitBreaker } from "./risk/circuitBreaker";
import { executionConfig } from "./orders/executionConfig";
import { liveTradingConfig } from "./orders/liveTradingConfig";

import { startExecutor } from "./orders/executor";
import { startStatusSyncWorker } from "./orders/statusSyncWorker";

import { initFillLedger, flushFillLedgerSync } from "./orders/fillLedger";
import { initKillSwitch, getKillSwitch } from "./risk/killSwitch";

import { getUpstoxTokenStatus } from "./brokers/upstox/UpstoxTokenProvider";
import { reconcileBrokerSnapshot } from "./trading/reconcileBrokerSnapshot";

// ✅ HARD handlers so Node cannot die silently
process.on("uncaughtException", (err) => {
  console.error("UNCAUGHT_EXCEPTION:", err);
  try {
    flushFillLedgerSync();
  } catch {}
});

process.on("unhandledRejection", (reason) => {
  console.error("UNHANDLED_REJECTION:", reason);
  try {
    flushFillLedgerSync();
  } catch {}
});

async function main() {
  console.log("BOOT: pid=", process.pid);
  console.log("BOOT: PORT=", env.PORT);

  // ✅ hydrate BOTH shared config objects from .env
  executionConfig.enabled = process.env.EXECUTION_ENABLED === "true";
  liveTradingConfig.enabled = process.env.LIVE_TRADING_ENABLED === "true";

  console.log("BOOT: EXECUTION_ENABLED =", executionConfig.enabled);
  console.log("BOOT: LIVE_TRADING_ENABLED =", liveTradingConfig.enabled);

  // ✅ load persisted fill ledger (restart-safe idempotency)
  initFillLedger();

  // ✅ flush ledger on shutdown signals (best-effort)
  process.on("SIGINT", () => {
    try {
      flushFillLedgerSync();
    } catch {}
    process.exit(0);
  });

  process.on("SIGTERM", () => {
    try {
      flushFillLedgerSync();
    } catch {}
    process.exit(0);
  });

  // ✅ load kill switch state (survives restarts)
  initKillSwitch();
  console.log("BOOT: killSwitch =", getKillSwitch());

  // ✅ fail-closed: disable LIVE trading if Upstox token missing/expired
  // (Token is stored via /admin/upstox/token)
  const tok = getUpstoxTokenStatus();
  if (!tok.present || tok.expired) {
    liveTradingConfig.enabled = false;
    console.log("BOOT: Upstox token missing/expired → LIVE_TRADING_DISABLED ✅");
  }

  // ✅ reconcile broker snapshot on startup (best-effort)
  // This does NOT require UPSTOX_ACCESS_TOKEN in .env; it uses your token provider.
  try {
    const r = await reconcileBrokerSnapshot();
    console.log("BOOT: broker snapshot reconcile ✅ active=", r.active_nonzero);
  } catch (e: any) {
    console.error("BOOT: broker snapshot reconcile FAILED ❌", e?.message ?? e);
  }
initCircuitBreaker();
console.log("BOOT: circuitBreaker =", (await import("./risk/circuitBreaker")).getCircuitBreakerState());
initStrategyDrawdownBreaker();

  // ✅ start workers ONCE (they read the SAME shared objects admin routes modify)
  startExecutor(executionConfig);
  startStatusSyncWorker();

  const app = await buildApp();

  app.addHook("onReady", async () => {
    console.log("FASTIFY: onReady ✅");
  });

  app.addHook("onClose", async () => {
    console.log("FASTIFY: onClose ❌");
    try {
      flushFillLedgerSync();
    } catch {}
  });

  try {
    console.log("LISTEN: starting...");
    await app.listen({ port: env.PORT, host: "127.0.0.1" });
    console.log(`LISTEN: ok ✅ http://127.0.0.1:${env.PORT}`);

    // keepalive log to prove process is alive
    setInterval(() => {
      console.log("ALIVE tick pid=", process.pid, "time=", new Date().toISOString());
    }, 5000);
  } catch (e) {
    console.error("LISTEN FAILED:", e);
    process.exit(1);
  }
}

main().catch((e) => {
  console.error("BOOT FAILED:", e);
  try {
    flushFillLedgerSync();
  } catch {}
  process.exit(1);
});
