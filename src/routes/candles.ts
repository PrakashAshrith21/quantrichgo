// src/routes/candles.ts

import { FastifyInstance } from "fastify";
import { ok } from "../http/response";
import { getTape } from "../strategies/candleTape";

export async function candleRoutes(app: FastifyInstance) {

  // Raw candle tape (all instruments)
  app.get("/market/tape", async () => {
    return ok(getTape());
  });

  // Filtered candles per instrument (for debugging / charts)
  app.get("/candles", async (req: any) => {
    const instrumentToken = String(req.query?.instrumentToken ?? "");
    const limit = Number(req.query?.limit ?? 50);

    let tape = getTape();

    if (instrumentToken) {
      tape = tape.filter(c => c.instrumentToken === instrumentToken);
    }

    const sliced = tape.slice(-Math.max(1, limit));

    return ok(sliced);
  });
}
