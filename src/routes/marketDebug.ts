import { FastifyInstance } from "fastify";
import { ok, fail } from "../http/response";
import { fetchUpstoxLtp, extractLtp } from "../brokers/upstox/UpstoxMarket";

export async function marketDebugRoutes(app: FastifyInstance) {
  app.get("/market/ltp", async (req: any, reply) => {
    const instrumentToken = String(req.query?.instrumentToken ?? "");
    if (!instrumentToken) {
      return reply.code(400).send(fail("MISSING_INSTRUMENT", "pass ?instrumentToken=..."));
    }

    try {
      const raw = await fetchUpstoxLtp(instrumentToken);
      const ltp = extractLtp(raw, instrumentToken);
      return ok({ instrumentToken, ltp, raw });
    } catch (e: any) {
      return reply.code(400).send(fail("LTP_FAILED", e?.message ?? "Failed"));
    }
  });
}
