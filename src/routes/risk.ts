// src/routes/risk.ts
import { FastifyInstance } from "fastify";
import { ok, fail } from "../http/response";
import { riskConfig } from "../risk/riskConfig";
import { riskCheckBeforeTrade } from "../risk/riskManager";

// ✅ Kill-switch store
import {
  killGlobal,
  unkillGlobal,
  killStrategy,
  unkillStrategy,
} from "../risk/riskStore";

export async function riskRoutes(app: FastifyInstance) {
  // ---------------------------------------------------------
  // Existing endpoints (KEEP) ✅
  // ---------------------------------------------------------

  // 1) Status
  app.get("/risk/status", async () => {
    return ok({ risk: riskConfig });
  });

  // 2) Update limits (no auth in v1)
  app.post("/risk/limits", async (req: any, reply) => {
    try {
      const b = req.body ?? {};
      if (b.enabled != null) riskConfig.enabled = Boolean(b.enabled);

      if (b.maxNotionalPerOrder != null) {
        const n = Number(b.maxNotionalPerOrder);
        if (!Number.isFinite(n) || n <= 0) {
          return reply.code(400).send(fail("BAD_MAX_NOTIONAL", "maxNotionalPerOrder must be > 0"));
        }
        riskConfig.maxNotionalPerOrder = n;
      }

      if (b.maxDailyLoss != null) {
        const n = Number(b.maxDailyLoss);
        if (!Number.isFinite(n)) {
          return reply.code(400).send(fail("BAD_MAX_DAILY_LOSS", "maxDailyLoss must be a number"));
        }
        riskConfig.maxDailyLoss = n;
      }

      if (b.maxOpenPositionsPerStrategy != null) {
        const n = Number(b.maxOpenPositionsPerStrategy);
        if (!Number.isFinite(n) || n < 1) {
          return reply
            .code(400)
            .send(fail("BAD_MAX_OPEN_POS", "maxOpenPositionsPerStrategy must be >= 1"));
        }
        riskConfig.maxOpenPositionsPerStrategy = n;
      }

      return ok({ risk: riskConfig });
    } catch (e: any) {
      return reply.code(400).send(fail("RISK_LIMITS_UPDATE_FAILED", e?.message ?? "Failed"));
    }
  });

  // 3) Preview a trade through risk manager
  app.post("/risk/preview", async (req: any, reply) => {
    try {
      const b = req.body ?? {};

      const strategyId = String(b.strategyId ?? "");
      const instrumentToken = String(b.instrumentToken ?? "");
      const side = String(b.side ?? "").toUpperCase() as "BUY" | "SELL";
      const qty = Number(b.qty);
      const price = Number(b.price);

      if (!strategyId || !instrumentToken || (side !== "BUY" && side !== "SELL")) {
        return reply.code(400).send(
          fail("BAD_RISK_PREVIEW", "Need strategyId, instrumentToken, side(BUY/SELL), qty, price")
        );
      }

      const res = riskCheckBeforeTrade({
        strategyId,
        instrumentToken,
        side,
        qty,
        price,
      });

      return ok({ passed: res.passed, reasons: res.reasons, warnings: res.warnings });
    } catch (e: any) {
      return reply.code(400).send(fail("RISK_PREVIEW_FAILED", e?.message ?? "Failed"));
    }
  });

  // ---------------------------------------------------------
  // NEW Kill-switch endpoints (NO STATUS ROUTE HERE) ✅
  // because /admin/risk/status already exists somewhere else
  // ---------------------------------------------------------

  // Global kill
  app.post("/admin/risk/kill", async (req: any) => {
    const reason = req.body?.reason ? String(req.body.reason) : "MANUAL_KILL";
    return ok(killGlobal(reason));
  });

  // Remove global kill
  app.post("/admin/risk/unkill", async () => {
    return ok(unkillGlobal());
  });

  // Kill a specific strategy
  app.post("/admin/risk/strategy/:id/kill", async (req: any, reply) => {
    const id = String(req.params?.id ?? "");
    if (!id) return reply.code(400).send(fail("BAD_STRATEGY_ID", "Missing id"));

    const reason = req.body?.reason ? String(req.body.reason) : "MANUAL_KILL";
    return ok(killStrategy(id, reason));
  });

  // Unkill a specific strategy
  app.post("/admin/risk/strategy/:id/unkill", async (req: any, reply) => {
    const id = String(req.params?.id ?? "");
    if (!id) return reply.code(400).send(fail("BAD_STRATEGY_ID", "Missing id"));

    return ok(unkillStrategy(id));
  });
}
