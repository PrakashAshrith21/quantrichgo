// src/routes/candles.ts
import { FastifyInstance } from "fastify";
import { ok, fail } from "../http/response";
import { getTape } from "../strategies/candleTape";

function safeInt(x: any, def: number) {
  const n = Number(x);
  if (!Number.isFinite(n)) return def;
  return Math.trunc(n);
}

export async function candleRoutes(app: FastifyInstance) {
  // Existing route (keep it)
  app.get("/market/tape", async () => ok(getTape()));

  // ✅ Alias route expected by your PowerShell tests:
  // GET /candles?instrumentToken=...&limit=20
  app.get("/candles", async (req: any, reply) => {
    try {
      const q = req.query ?? {};
      const instrumentToken = q.instrumentToken ? String(q.instrumentToken) : "";
      const limit = Math.min(500, Math.max(1, safeInt(q.limit, 50)));

      const tape = getTape() ?? [];

      // If no instrumentToken is provided, return last N candles globally
      if (!instrumentToken) {
        return ok(tape.slice(0, limit));
      }

      const filtered = tape.filter((c: any) => c.instrumentToken === instrumentToken);
      return ok(filtered.slice(0, limit));
    } catch (e: any) {
      return reply.code(400).send(fail("CANDLES_QUERY_FAILED", e?.message ?? "Failed"));
    }
  });
}
