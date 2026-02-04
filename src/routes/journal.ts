import { FastifyInstance } from "fastify";
import { listPaperTrades } from "../paper/paperStore";
import { ok, fail } from "../http/response";

function csvEscape(x: any) {
  const s = String(x ?? "");
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export async function journalRoutes(app: FastifyInstance) {
  // JSON export (UI / later AI journaling)
  app.get("/paper/journal.json", async (req: any, reply) => {
    try {
      const strategyId = req.query?.strategyId ? String(req.query.strategyId) : undefined;
      const trades = listPaperTrades();
      const filtered = strategyId ? trades.filter(t => t.strategyId === strategyId) : trades;

      return ok({
        exportedAt: new Date().toISOString(),
        count: filtered.length,
        trades: filtered,
      });
    } catch (e: any) {
      return reply.code(400).send(fail("JOURNAL_JSON_FAILED", e?.message ?? "Failed"));
    }
  });

  // CSV export (for Excel / sharing)
  app.get("/paper/journal.csv", async (req: any, reply) => {
    try {
      const strategyId = req.query?.strategyId ? String(req.query.strategyId) : undefined;
      const trades = listPaperTrades();
      const filtered = strategyId ? trades.filter(t => t.strategyId === strategyId) : trades;

      // newest first -> reverse to oldest first for readability
      const rows = [...filtered].reverse();

      const header = [
        "ts",
        "strategyId",
        "instrumentToken",
        "side",
        "qty",
        "price",
        "reason",
        "meta",
      ];

      const lines: string[] = [];
      lines.push(header.join(","));

      for (const t of rows as any[]) {
        const line = [
          csvEscape(t.ts),
          csvEscape(t.strategyId),
          csvEscape(t.instrumentToken),
          csvEscape(t.side),
          csvEscape(t.qty),
          csvEscape(t.price),
          csvEscape(t.reason ?? ""),
          csvEscape(t.meta ? JSON.stringify(t.meta) : ""),
        ].join(",");

        lines.push(line);
      }

      const csv = lines.join("\n");

      reply.header("Content-Type", "text/csv; charset=utf-8");
      reply.header("Content-Disposition", `attachment; filename="paper-journal.csv"`);

      return reply.send(csv);
    } catch (e: any) {
      return reply.code(400).send(fail("JOURNAL_CSV_FAILED", e?.message ?? "Failed"));
    }
  });
}
