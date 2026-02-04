import { FastifyInstance } from "fastify";
import { ok } from "../http/response";

import { listPaperTrades } from "../paper/paperStore";
import { listOrders } from "../orders/store";

// ✅ You likely already have signals store because recordSignal() exists in engine.ts
// If this import errors, see section #2 below (signals.ts).
import { listSignals } from "../strategies/signals";

type TimelineItem =
  | {
      ts: string;
      kind: "SIGNAL";
      strategyId: string;
      side?: "BUY" | "SELL";
      price?: number;
      title: string;
      data?: any;
    }
  | {
      ts: string;
      kind: "PAPER_TRADE";
      strategyId: string;
      side: "BUY" | "SELL";
      price: number;
      qty: number;
      title: string;
      data?: any;
    }
  | {
      ts: string;
      kind: "LIVE_ORDER_EVENT";
      strategyId: string;
      orderId: string;
      state: string;
      title: string;
      data?: any;
    };

function byTsAsc(a: { ts: string }, b: { ts: string }) {
  return new Date(a.ts).getTime() - new Date(b.ts).getTime();
}

export async function strategyTimelineRoutes(app: FastifyInstance) {
  /**
   * One unified timeline for a strategy:
   * - signals (engine)
   * - paper trades
   * - live order state transitions (from order store events)
   */
  app.get("/strategies/:id/timeline", async (req: any) => {
    const strategyId = String(req.params.id);

    // optional toggles
    const includeSignals = String(req.query?.signals ?? "1") !== "0";
    const includePaper = String(req.query?.paper ?? "1") !== "0";
    const includeOrders = String(req.query?.orders ?? "1") !== "0";

    const items: TimelineItem[] = [];

    // ---------------- SIGNALS ----------------
    if (includeSignals) {
      const signals = (listSignals?.() ?? []).filter((s: any) => s.strategyId === strategyId);

      for (const s of signals as any[]) {
        items.push({
          ts: String(s.ts),
          kind: "SIGNAL",
          strategyId,
          side: s.signal,
          price: s.price,
          title: `${s.signal} signal @ ${s.price ?? "?"}`,
          data: {
            reason: s.reason,
            meta: s.meta,
          },
        });
      }
    }

    // ---------------- PAPER TRADES ----------------
    if (includePaper) {
      const trades = listPaperTrades().filter((t: any) => t.strategyId === strategyId);

      for (const t of trades as any[]) {
        items.push({
          ts: String(t.ts),
          kind: "PAPER_TRADE",
          strategyId,
          side: t.side,
          qty: Number(t.qty ?? 0),
          price: Number(t.price ?? 0),
          title: `PAPER ${t.side} ${t.qty} @ ${t.price}`,
          data: {
            reason: t.reason,
            meta: t.meta,
            instrumentToken: t.instrumentToken,
            tradeId: t.id,
          },
        });
      }
    }

    // ---------------- LIVE ORDER EVENTS ----------------
    if (includeOrders) {
      const orders = listOrders().filter((o: any) => o.strategyId === strategyId);

      for (const o of orders as any[]) {
        const orderId = String(o.orderId);

        const events = Array.isArray(o.events) ? o.events : [];
        for (const ev of events) {
          items.push({
            ts: String(ev.at),
            kind: "LIVE_ORDER_EVENT",
            strategyId,
            orderId,
            state: String(ev.state),
            title: `LIVE ${orderId}: ${ev.state}`,
            data: {
              note: ev.note,
              brokerOrderId: o.brokerOrderId,
              normalized: o.normalized,
            },
          });
        }
      }
    }

    items.sort(byTsAsc);

    return ok({
      strategyId,
      count: items.length,
      items,
    });
  });
}
