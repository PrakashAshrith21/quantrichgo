// src/routes/devCandle.ts

import { FastifyInstance } from "fastify";
import { z } from "zod";
import { ok, fail } from "../http/response";
import { onCandle } from "../strategies/engine";

const BodySchema = z.object({
  instrumentToken: z.string().min(3),
  close: z.number().positive(),
  open: z.number().optional(),
  high: z.number().optional(),
  low: z.number().optional(),
  ts: z.string().optional(),
});

function devEnabled() {
  return process.env.ENABLE_DEV_ROUTES === "true";
}

export async function devCandleRoutes(app: FastifyInstance) {
  if (!devEnabled()) return;

  app.post("/dev/candle", async (req: any, reply) => {
    try {
      const body = BodySchema.parse(req.body);

      const ts = body.ts ?? new Date().toISOString();
      const close = body.close;

      onCandle({
        instrumentToken: body.instrumentToken,
        ts,
        open: body.open ?? close,
        high: body.high ?? close,
        low: body.low ?? close,
        close,
      });

      return ok({ injected: true, instrumentToken: body.instrumentToken, close, ts });
    } catch (e: any) {
      return reply.code(400).send(fail("DEV_CANDLE_FAILED", e?.message ?? "Invalid"));
    }
  });
}
