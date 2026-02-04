import { FastifyInstance } from "fastify";
import { ok } from "../http/response";
import { startRunner, stopRunner, runnerStatus } from "../strategies/runner";

export async function runnerRoutes(app: FastifyInstance) {
  app.get("/runner/status", async () => ok(runnerStatus()));

  app.post("/runner/start", async () => {
    startRunner();
    return ok({ running: true });
  });

  app.post("/runner/stop", async () => {
    stopRunner();
    return ok({ running: false });
  });
}
