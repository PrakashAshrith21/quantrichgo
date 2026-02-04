import { FastifyInstance } from "fastify";
import { z } from "zod";
import { onCandle } from "../strategies/engine";
import { ok, fail } from "../http/response";

const BodySchema = z.object({
  instrumentToken: z.string().min(3),
  close: z.number().positive(),
  ts: z.string().optional(),
});

function devEnabled() {
  return process.env.ENABLE_DEV_ROUTES === "true";
}

export async function devCandleRoutes(app: FastifyInstance) {
  // If not enabled, DO NOT register route at all
  if (!devEnabled()) return;

  app.post("/dev/candle", async (req: any, reply) => {
    try {
      const body = BodySchema.parse(req.body);

      const ts = body.ts ?? new Date().toISOString();
      const close = body.close;

      onCandle({
        instrumentToken: body.instrumentToken,
        ts,
        open: close,
        high: close,
        low: close,
        close,
      });

      return ok({ injected: true, instrumentToken: body.instrumentToken, close, ts });
    } catch (e: any) {
      return reply.code(400).send(fail("DEV_CANDLE_FAILED", e?.message ?? "Invalid"));
    }
  });
}
