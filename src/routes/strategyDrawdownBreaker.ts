// src/routes/strategyDrawdownBreaker.ts
import { FastifyInstance } from "fastify";
import { ok, fail } from "../http/response";
import { requireAdmin } from "../security/adminGuard";

import {
  getStrategyDrawdownState,
  setStrategyDrawdownConfig,
  resetTodayStrategyDrawdown,
  breakerUnkillStrategy,
} from "../risk/strategyDrawdownBreaker";

export async function strategyDrawdownBreakerRoutes(app: FastifyInstance) {
  // GET state
  app.get("/admin/strategy-breaker", async (req: any) => {
    requireAdmin(req);
    return ok({ ts: new Date().toISOString(), state: getStrategyDrawdownState() });
  });

  // POST config
  app.post("/admin/strategy-breaker/config", async (req: any, reply) => {
    requireAdmin(req);
    try {
      const state = setStrategyDrawdownConfig(req.body ?? {});
      return ok({ ts: new Date().toISOString(), state });
    } catch (e: any) {
      return reply.code(400).send(fail("STRATEGY_BREAKER_CONFIG_FAILED", e?.message ?? "Failed"));
    }
  });

  // POST reset today
  app.post("/admin/strategy-breaker/reset-today", async (req: any) => {
    requireAdmin(req);
    const state = resetTodayStrategyDrawdown();
    return ok({ ts: new Date().toISOString(), state });
  });

  // POST unkill
  app.post("/admin/strategy-breaker/unkill/:id", async (req: any) => {
    requireAdmin(req);
    const strategyId = String(req.params.id ?? "");
    const state = breakerUnkillStrategy(strategyId);
    return ok({ ts: new Date().toISOString(), state });
  });
}
