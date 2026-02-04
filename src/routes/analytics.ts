import { FastifyInstance } from "fastify";
import { ok, fail } from "../http/response";
import { snapshot } from "../paper/analytics";

export async function analyticsRoutes(app: FastifyInstance) {
  app.get("/paper/analytics", async (req: any, reply) => {
    try {
      const strategyId = req.query?.strategyId ? String(req.query.strategyId) : undefined;
      return ok(snapshot(strategyId));
    } catch (e: any) {
      return reply.code(400).send(fail("ANALYTICS_FAILED", e?.message ?? "Failed"));
    }
  });
}
