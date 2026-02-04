import { FastifyInstance } from "fastify";
import { ok } from "../http/response";
import { paperFileStore } from "../storage/paperStoreFile";
import { listPaperTrades, listPaperPositions } from "../paper/paperStore";
import fs from "fs";

export async function paperDebugRoutes(app: FastifyInstance) {
  app.get("/paper/_debug", async () => {
    const files = paperFileStore.files();

    const tradesOnDisk = fs.existsSync(files.TRADES_FILE)
      ? JSON.parse(fs.readFileSync(files.TRADES_FILE, "utf8"))
      : null;

    return ok({
      files,
      memTradesCount: listPaperTrades().length,
      memPositionsCount: listPaperPositions().length,
      diskTradesCount: Array.isArray(tradesOnDisk) ? tradesOnDisk.length : null,
    });
  });
}
