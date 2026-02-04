import { FastifyInstance } from "fastify";
import { ok } from "../http/response";
import { getStrategyHealth } from "../strategies/health";

export async function strategyHealthRoutes(app: FastifyInstance) {
  app.get("/health/strategies", async () => {
    return ok(getStrategyHealth());
  });
}
