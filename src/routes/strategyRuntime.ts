import { FastifyInstance } from "fastify";
import { ok } from "../http/response";
import { listStrategies } from "../strategies/store";
import { getRuntime } from "../strategies/runtime";

export async function runtimeRoutes(app: FastifyInstance) {
  app.get("/strategies/runtime", async () => {
    const strategies = listStrategies();

    const data = strategies.map((s) => {
      const rt = getRuntime(s.id);
      return {
        strategyId: s.id,
        lastFast: rt.lastFast ?? null,
        lastSlow: rt.lastSlow ?? null,
        inPosition: Boolean(rt.inPosition),
        lastSignal: rt.lastSignal ?? "NONE",
        lastTs: rt.lastTs ?? null,
        lastRelation: rt.lastRelation ?? null,
        cooldownUntil: rt.cooldownUntil ?? null,
      };
    });

    return ok(data);
  });
}
