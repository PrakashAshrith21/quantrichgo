import { FastifyInstance } from "fastify";
import { ok, fail } from "../http/response";
import { onCandle } from "../strategies/engine";

export async function marketRoutes(app: FastifyInstance) {
  // Push ONE candle manually (v1)
  app.post("/market/candle", async (req: any, reply) => {
    const c = req.body;

    if (!c?.instrumentToken || !c?.ts || c?.close == null) {
      return reply.code(400).send(fail("BAD_CANDLE", "Need instrumentToken, ts, close"));
    }

    onCandle({
      instrumentToken: String(c.instrumentToken),
      ts: String(c.ts),
      open: Number(c.open ?? c.close),
      high: Number(c.high ?? c.close),
      low: Number(c.low ?? c.close),
      close: Number(c.close),
      // ✅ removed volume for now
    });

    return ok({ received: true });
  });
}
