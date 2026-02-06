// src/routes/backtest.ts
import { FastifyInstance } from "fastify";
import { ok, fail } from "../http/response";
import { runBacktest } from "../backtest/engine";

export async function backtestRoutes(app: FastifyInstance) {
  app.post("/backtest/run", async (req: any, reply) => {
    try {
      const body = req.body ?? {};

      const res = runBacktest(body);
      return ok(res);
    } catch (e: any) {
      return reply.code(400).send(fail("BACKTEST_FAILED", e?.message ?? "Failed"));
    }
  });
}
