import path from "path";
import dotenv from "dotenv";

// ✅ Load .env first (before importing modules that read process.env)
dotenv.config({ path: path.join(process.cwd(), ".env") });

// ✅ HARD handlers so Node cannot die silently
process.on("uncaughtException", (err) => {
  console.error("UNCAUGHT_EXCEPTION:", err);
});

process.on("unhandledRejection", (reason) => {
  console.error("UNHANDLED_REJECTION:", reason);
});

import { buildApp } from "./app";
import { env } from "./config/env";

import { executionConfig } from "./orders/executionConfig";
import { liveTradingConfig } from "./orders/liveTradingConfig";

import { startExecutor } from "./orders/executor";
import { startStatusSyncWorker } from "./orders/statusSyncWorker";

async function main() {
  console.log("BOOT: pid=", process.pid);
  console.log("BOOT: PORT=", env.PORT);

  // ✅ hydrate BOTH shared config objects from .env
  executionConfig.enabled = process.env.EXECUTION_ENABLED === "true";
  liveTradingConfig.enabled = process.env.LIVE_TRADING_ENABLED === "true";

  console.log("BOOT: EXECUTION_ENABLED =", executionConfig.enabled);
  console.log("BOOT: LIVE_TRADING_ENABLED =", liveTradingConfig.enabled);

  // ✅ start workers ONCE (they read the SAME shared objects admin routes modify)
  startExecutor(executionConfig);
  startStatusSyncWorker();

  const app = await buildApp();

  app.addHook("onReady", async () => {
    console.log("FASTIFY: onReady ✅");
  });

  app.addHook("onClose", async () => {
    console.log("FASTIFY: onClose ❌");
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
  process.exit(1);
});
