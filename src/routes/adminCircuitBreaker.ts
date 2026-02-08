// src/routes/adminCircuitBreaker.ts
import { FastifyInstance } from "fastify";
import { ok } from "../http/response";
import { requireAdmin } from "../security/adminGuard";
import {
  getCircuitBreakerState,
  configureCircuitBreaker,
  resetCircuitBreakerToday,
} from "../risk/circuitBreaker";

export async function adminCircuitBreakerRoutes(app: FastifyInstance) {
  app.get("/admin/circuit-breaker", async (req: any) => {
    requireAdmin(req);
    return ok({ ts: new Date().toISOString(), circuitBreaker: getCircuitBreakerState() });
  });

  app.post("/admin/circuit-breaker/config", async (req: any) => {
    requireAdmin(req);
    const dailyMaxLoss = req.body?.dailyMaxLoss;
    const perStrategyMaxLoss = req.body?.perStrategyMaxLoss;

    const updated = configureCircuitBreaker({ dailyMaxLoss, perStrategyMaxLoss });
    return ok({ ts: new Date().toISOString(), circuitBreaker: updated });
  });

  app.post("/admin/circuit-breaker/reset-today", async (req: any) => {
    requireAdmin(req);
    const updated = resetCircuitBreakerToday();
    return ok({ ts: new Date().toISOString(), circuitBreaker: updated });
  });
}
