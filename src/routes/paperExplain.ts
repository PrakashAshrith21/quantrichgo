import { FastifyInstance } from "fastify";
import { ok, fail } from "../http/response";
import { getPaperTradeById } from "../paper/paperStore";
import { explainPaperTrade } from "../paper/explain";

export async function paperExplainRoutes(app: FastifyInstance) {
  app.get("/paper/trades/:id/explain", async (req: any, reply) => {
    const id = String(req.params.id);
    const t = getPaperTradeById(id);

    if (!t) return reply.code(404).send(fail("TRADE_NOT_FOUND", "No such trade"));

    return ok(explainPaperTrade(t as any));
  });
}
