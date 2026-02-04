import { FastifyInstance } from "fastify";
import { ok } from "../http/response";
import { strategyFileStore } from "../storage/strategyStore";

export async function strategyDebugRoutes(app: FastifyInstance) {
  app.get("/strategies/_file", async () =>
    ok({ file: strategyFileStore.filePath() })
  );
}
