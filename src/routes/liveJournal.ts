import { FastifyInstance } from "fastify";
import { ok, fail } from "../http/response";
import { listOrders } from "../orders/store";

function csvEscape(x: any) {
  const s = String(x ?? "");
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export async function liveJournalRoutes(app: FastifyInstance) {
  // JSON export of LIVE orders (optionally filter by strategyId)
  app.get("/live/journal.json", async (req: any, reply) => {
    try {
      const strategyId = req.query?.strategyId ? String(req.query.strategyId) : undefined;

      // newest first by store.ts sorting => convert if needed
      const orders = listOrders();
      const filtered = strategyId
        ? orders.filter((o: any) => o.strategyId === strategyId)
        : orders;

      // Keep only safe, UI-friendly fields
      const rows = filtered.map((o: any) => ({
        orderId: o.orderId,
        brokerOrderId: o.brokerOrderId ?? null,
        strategyId: o.strategyId ?? null,
        state: o.state,
        instrumentToken: o.normalized?.instrumentToken ?? null,
        side: o.normalized?.side ?? null,
        qty: o.normalized?.qty ?? null,
        price: o.normalized?.price ?? null,
        createdAt: o.events?.[0]?.at ?? null,
        lastAt: o.events?.length ? o.events[o.events.length - 1].at : null,
        lastNote: o.events?.length ? o.events[o.events.length - 1].note ?? null : null,
        events: o.events ?? [],
      }));

      return ok({
        exportedAt: new Date().toISOString(),
        count: rows.length,
        orders: rows,
      });
    } catch (e: any) {
      return reply.code(400).send(fail("LIVE_JOURNAL_JSON_FAILED", e?.message ?? "Failed"));
    }
  });

  // CSV export of LIVE orders
  app.get("/live/journal.csv", async (req: any, reply) => {
    try {
      const strategyId = req.query?.strategyId ? String(req.query.strategyId) : undefined;

      const orders = listOrders();
      const filtered = strategyId
        ? orders.filter((o: any) => o.strategyId === strategyId)
        : orders;

      // old -> new for readability
      const rows = [...filtered].reverse();

      const header = [
        "createdAt",
        "orderId",
        "brokerOrderId",
        "strategyId",
        "state",
        "instrumentToken",
        "side",
        "qty",
        "price",
        "lastAt",
        "lastNote",
      ];

      const lines: string[] = [];
      lines.push(header.join(","));

      for (const o of rows as any[]) {
        const createdAt = o.events?.[0]?.at ?? "";
        const lastAt = o.events?.length ? o.events[o.events.length - 1].at : "";
        const lastNote = o.events?.length ? o.events[o.events.length - 1].note ?? "" : "";

        const line = [
          csvEscape(createdAt),
          csvEscape(o.orderId),
          csvEscape(o.brokerOrderId ?? ""),
          csvEscape(o.strategyId ?? ""),
          csvEscape(o.state),
          csvEscape(o.normalized?.instrumentToken ?? ""),
          csvEscape(o.normalized?.side ?? ""),
          csvEscape(o.normalized?.qty ?? ""),
          csvEscape(o.normalized?.price ?? ""),
          csvEscape(lastAt),
          csvEscape(lastNote),
        ].join(",");

        lines.push(line);
      }

      const csv = lines.join("\n");

      reply.header("Content-Type", "text/csv; charset=utf-8");
      reply.header("Content-Disposition", `attachment; filename="live-journal.csv"`);

      return reply.send(csv);
    } catch (e: any) {
      return reply.code(400).send(fail("LIVE_JOURNAL_CSV_FAILED", e?.message ?? "Failed"));
    }
  });
}
