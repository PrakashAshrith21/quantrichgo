import { FastifyInstance } from "fastify";
import { listSignals } from "../strategies/signals";
import { ok } from "../http/response";

export async function strategySignalsRoutes(app: FastifyInstance) {

  app.get("/strategies/:id/signals", async (req: any) => {
    const strategyId = String(req.params.id);
    const data = listSignals(strategyId);
    return ok(data);
  });

}
