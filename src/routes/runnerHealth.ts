import { FastifyInstance } from "fastify";
import { ok } from "../http/response";
import { getRunnerHealth } from "../runner/health";

export async function runnerHealthRoutes(app: FastifyInstance) {
  // ✅ This is the endpoint you tried
  app.get("/runner/health", async () => {
    return ok(getRunnerHealth());
  });
}
