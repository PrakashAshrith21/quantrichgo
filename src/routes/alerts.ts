import { FastifyInstance } from "fastify";
import { ok } from "../http/response";
import { listAlerts, clearAlerts } from "../alerts/alertsStore";

export async function alertsRoutes(app: FastifyInstance) {
  app.get("/alerts", async () => {
    return ok(listAlerts());
  });

  app.delete("/alerts", async () => {
    clearAlerts();
    return ok({ cleared: true });
  });
}
