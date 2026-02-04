import { riskConfig } from "./riskConfig";
import { listPaperTrades, getPaperPosition } from "../paper/paperStore";
import { isGlobalKilled, isStrategyKilled, getKillState } from "./riskStore";

export type RiskResult = {
  passed: boolean;
  reasons: string[];
  warnings: string[];
};

function safeNum(x: any) {
  const n = Number(x);
  return Number.isFinite(n) ? n : 0;
}

function dayKeyIST(input: Date | string) {
  const d = typeof input === "string" ? new Date(input) : input;
  if (!Number.isFinite(d.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(d);

  const y = parts.find((p) => p.type === "year")?.value ?? "0000";
  const m = parts.find((p) => p.type === "month")?.value ?? "00";
  const da = parts.find((p) => p.type === "day")?.value ?? "00";
  return `${y}-${m}-${da}`;
}

function computePaperRealizedPnlTodayIST(): number {
  const trades = listPaperTrades().slice().reverse(); // oldest -> newest
  const today = dayKeyIST(new Date());

  type OpenLot = { qty: number; avgPrice: number };
  const open = new Map<string, OpenLot>();
  let realized = 0;

  for (const t of trades as any[]) {
    const ts = String(t?.ts ?? "");
    const tDay = dayKeyIST(ts);
    if (!tDay || tDay !== today) continue;

    const strategyId = String(t?.strategyId ?? "");
    const instrumentToken = String(t?.instrumentToken ?? "");
    const side = String(t?.side ?? "").toUpperCase();
    const qty = safeNum(t?.qty);
    const price = safeNum(t?.price);

    if (!strategyId || !instrumentToken || qty <= 0 || !Number.isFinite(price) || price <= 0) {
      continue;
    }

    const k = `${strategyId}|${instrumentToken}`;
    const lot = open.get(k) ?? { qty: 0, avgPrice: 0 };

    if (side === "BUY") {
      const newQty = lot.qty + qty;
      const newAvg =
        newQty > 0 ? (lot.avgPrice * lot.qty + price * qty) / newQty : price;
      open.set(k, { qty: newQty, avgPrice: newAvg });
      continue;
    }

    if (side === "SELL") {
      const sellQty = Math.min(lot.qty, qty);
      if (sellQty > 0) {
        realized += (price - lot.avgPrice) * sellQty;
        lot.qty = Math.max(0, lot.qty - sellQty);
      }
      if (lot.qty <= 0) open.delete(k);
      else open.set(k, lot);
      continue;
    }
  }

  return Number(realized.toFixed(2));
}

export function riskCheckBeforeTrade(args: {
  strategyId: string;
  instrumentToken: string;
  side: "BUY" | "SELL";
  qty: number;
  price: number;
  mode?: "PAPER" | "LIVE";
}): RiskResult {
  const { strategyId, instrumentToken, side, qty, price } = args;
  const mode = args.mode ?? "PAPER";

  const reasons: string[] = [];
  const warnings: string[] = [];

  // ✅ Kill switches (apply to LIVE always; PAPER optional but we’ll enforce for safety)
  if (isGlobalKilled()) {
    const st = getKillState();
    reasons.push(`GLOBAL_KILL_SWITCH:${st.globalKillReason ?? "ON"}`);
  }

  if (strategyId && isStrategyKilled(strategyId)) {
    reasons.push(`STRATEGY_KILLED:${strategyId}`);
  }

  if (!riskConfig.enabled) {
    warnings.push("RISK_DISABLED_V1");
    // even if risk disabled, kill switch should still block
    return { passed: reasons.length === 0, reasons, warnings };
  }

  if (!strategyId) reasons.push("MISSING_STRATEGY_ID");
  if (!instrumentToken) reasons.push("MISSING_INSTRUMENT");
  if (!Number.isFinite(qty) || qty <= 0) reasons.push("BAD_QTY");
  if (!Number.isFinite(price) || price <= 0) reasons.push("BAD_PRICE");

  const notional = safeNum(qty) * safeNum(price);
  if (!Number.isFinite(notional) || notional <= 0) {
    reasons.push("BAD_NOTIONAL");
  } else if (notional > riskConfig.maxNotionalPerOrder) {
    reasons.push(`MAX_NOTIONAL_EXCEEDED:${notional} > ${riskConfig.maxNotionalPerOrder}`);
  }

  // PAPER-only position check
  if (mode === "PAPER") {
    const pos = getPaperPosition(strategyId, instrumentToken);
    const inPosition = (pos?.qty ?? 0) > 0;
    if (side === "BUY" && inPosition && riskConfig.maxOpenPositionsPerStrategy <= 1) {
      reasons.push("ALREADY_IN_POSITION");
    }
  } else {
    warnings.push("LIVE_POSITION_RECONCILE_NOT_IMPLEMENTED_YET");
  }

  const todayPnl = computePaperRealizedPnlTodayIST();
  if (todayPnl <= riskConfig.maxDailyLoss) {
    reasons.push(`DAILY_LOSS_LIMIT_HIT:${todayPnl} <= ${riskConfig.maxDailyLoss}`);
  }

  warnings.push(`TODAY_PNL_IST=${todayPnl}`);
  warnings.push(`MODE=${mode}`);

  return {
    passed: reasons.length === 0,
    reasons,
    warnings,
  };
}
