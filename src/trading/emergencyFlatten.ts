// src/trading/emergencyFlatten.ts
import crypto from "crypto";

import { listInStates, transition, OrderState } from "../orders/store";
import { cancelUpstoxOrder } from "../brokers/upstox/UpstoxCancel";
import { listLivePositions } from "./livePositionStore";

import { validateOrder } from "../orders/validate";
import { riskCheck } from "../orders/riskGate";
import { createOrder, getOrder } from "../orders/store";

import { reconcileBrokerSnapshot } from "./reconcileBrokerSnapshot";

function safeStr(x: any): string {
  return typeof x === "string" ? x : "";
}

function safeNum(x: any): number {
  const n = Number(x);
  return Number.isFinite(n) ? n : 0;
}

async function cancelActiveOrdersForStrategy(args: { strategyId?: string; reason: string; dryRun: boolean }) {
  const watchStates: OrderState[] = ["BROKER_ACK", "OPEN", "SENT_TO_BROKER"];
  const activeOrders = listInStates(watchStates).filter((o) => !!o.brokerOrderId);

  const scope = args.strategyId ? activeOrders.filter((o) => o.strategyId === args.strategyId) : activeOrders;

  const cancels = scope.map((o) => ({
    orderId: o.orderId,
    brokerOrderId: o.brokerOrderId!,
    broker: safeStr((o.normalized as any)?.broker ?? "UPSTOX"),
    state: o.state,
    strategyId: o.strategyId,
  }));

  if (args.dryRun) return { cancels, cancelled: 0 };

  let cancelled = 0;
  for (const c of cancels) {
    try {
      transition(c.orderId, "CANCEL_REQUESTED", args.reason);

      if (String(c.broker).toUpperCase() === "UPSTOX") {
        await cancelUpstoxOrder(c.brokerOrderId);
        cancelled++;
      }
    } catch {
      // ignore, best-effort
    }
  }

  return { cancels, cancelled };
}

function buildExitPlan(args: { strategyId?: string }) {
  const pos = listLivePositions().filter((p) => safeNum(p.qty) > 0);
  const scope = args.strategyId ? pos.filter((p) => p.strategyId === args.strategyId) : pos;

  return scope.map((p) => ({
    strategyId: p.strategyId,
    instrumentToken: String(p.instrumentToken),
    qty: safeNum(p.qty),
    side: "SELL" as const,
    broker: "UPSTOX" as const, // later: read from position metadata if you add multi-broker positions
  }));
}

function queueExitOrder(args: { strategyId: string; instrumentToken: string; qty: number; broker: string; reason: string }) {
  const orderId = "ord_" + crypto.randomBytes(8).toString("hex");

  const req: any = {
    broker: args.broker,
    side: "SELL",
    qty: args.qty,
    instrumentToken: args.instrumentToken,
    product: "I",
    orderType: "MARKET",
    validity: "DAY",
    tag: `autoflat_${Date.now()}`,
  };

  const normalized = validateOrder(req);
  (normalized as any).broker = args.broker;

  const risk = riskCheck(normalized);

  createOrder(orderId, normalized, args.strategyId);
  transition(orderId, "VALIDATED");

  // exits must win. If your risk engine blocks SELL exits, we fail-open.
  if (!risk.passed) {
    transition(orderId, "ACCEPTED");
    transition(orderId, "QUEUED", `AUTO_FLATTEN_EXIT_RISK_BYPASS: ${args.reason}`);
  } else {
    transition(orderId, "RISK_PASSED");
    transition(orderId, "ACCEPTED");
    transition(orderId, "QUEUED", `AUTO_FLATTEN_EXIT: ${args.reason}`);
  }

  return getOrder(orderId);
}

/**
 * Emergency flatten ALL (admin panic button):
 * - reconcile broker snapshot first (best-effort)
 * - cancel open/working broker orders (best-effort)
 * - queue MARKET exits for all in-memory live positions with qty>0
 */
export async function emergencyFlattenAll(args: { dryRun: boolean; reason?: string }) {
  const reason = args.reason?.trim() ? String(args.reason).trim() : "EMERGENCY_FLATTEN";

  // ✅ 0) Reconcile broker snapshot first (best-effort)
  let brokerReconcile: any = null;
  try {
    brokerReconcile = await reconcileBrokerSnapshot();
  } catch (e: any) {
    brokerReconcile = { ok: false, error: e?.message ?? "BROKER_RECONCILE_FAILED" };
  }

  const c = await cancelActiveOrdersForStrategy({ strategyId: undefined, reason, dryRun: args.dryRun });
  const exits = buildExitPlan({ strategyId: undefined });

  if (args.dryRun) {
    return {
      dryRun: true,
      reason,
      brokerReconcile,
      cancels: c.cancels,
      exits,
    };
  }

  const createdExitOrders: any[] = [];
  for (const x of exits) {
    try {
      const o = queueExitOrder({
        strategyId: x.strategyId,
        instrumentToken: x.instrumentToken,
        qty: x.qty,
        broker: x.broker,
        reason,
      });
      if (o) createdExitOrders.push(o);
    } catch {
      // ignore
    }
  }

  return {
    dryRun: false,
    reason,
    brokerReconcile,
    cancelRequested: c.cancels.length,
    exitsQueued: createdExitOrders.length,
    exitOrders: createdExitOrders,
  };
}

/**
 * Auto-flatten a SINGLE strategy (used by drawdown breaker):
 * - cancel ONLY that strategy's working orders (best-effort)
 * - queue MARKET exits for ONLY that strategy's live positions (best-effort)
 *
 * No broker snapshot reconcile (fast path). It relies on livePositionStore.
 */
export async function emergencyFlattenStrategy(args: { strategyId: string; reason: string; dryRun?: boolean }) {
  const strategyId = String(args.strategyId || "").trim();
  const reason = args.reason?.trim() ? String(args.reason).trim() : "AUTO_FLATTEN";

  if (!strategyId) {
    return { dryRun: !!args.dryRun, reason, error: "MISSING_STRATEGY_ID", cancels: [], exits: [] };
  }

  const c = await cancelActiveOrdersForStrategy({ strategyId, reason, dryRun: !!args.dryRun });
  const exits = buildExitPlan({ strategyId });

  if (args.dryRun) {
    return { dryRun: true, reason, strategyId, cancels: c.cancels, exits };
  }

  const createdExitOrders: any[] = [];
  for (const x of exits) {
    try {
      const o = queueExitOrder({
        strategyId: x.strategyId,
        instrumentToken: x.instrumentToken,
        qty: x.qty,
        broker: x.broker,
        reason,
      });
      if (o) createdExitOrders.push(o);
    } catch {
      // ignore
    }
  }

  return {
    dryRun: false,
    reason,
    strategyId,
    cancelRequested: c.cancels.length,
    exitsQueued: createdExitOrders.length,
    exitOrders: createdExitOrders,
  };
}
