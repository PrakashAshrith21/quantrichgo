import { recordLiveTrade } from "./liveTradeStore";

type LivePosition = {
  strategyId: string;
  instrumentToken: string;
  qty: number;
  avgPrice: number;
  entryTs?: string;
};

const POS = new Map<string, LivePosition>();

function key(strategyId: string, instrumentToken: string) {
  return `${strategyId}::${instrumentToken}`;
}

function safeNum(x: any): number {
  const n = Number(x);
  return Number.isFinite(n) ? n : 0;
}

export function applyLiveFill(args: {
  strategyId: string;
  instrumentToken: string;
  side: "BUY" | "SELL";
  qty: number;
  price: number;
  ts?: string;
}) {
  const ts = args.ts ?? new Date().toISOString();
  const k = key(args.strategyId, args.instrumentToken);

  const p =
    POS.get(k) ?? {
      strategyId: args.strategyId,
      instrumentToken: args.instrumentToken,
      qty: 0,
      avgPrice: 0,
    };

  const qty = safeNum(args.qty);
  const price = safeNum(args.price);

  if (args.side === "BUY") {
    const newQty = p.qty + qty;
    p.avgPrice = newQty > 0 ? (p.avgPrice * p.qty + price * qty) / newQty : 0;
    p.qty = newQty;
    if (!p.entryTs) p.entryTs = ts;
    POS.set(k, p);
    return;
  }

  // SELL → close
  if (p.qty <= 0) return;

  const closeQty = Math.min(p.qty, qty);
  const pnl = (price - p.avgPrice) * closeQty;

  recordLiveTrade({
    mode: "LIVE",
    strategyId: args.strategyId,
    instrumentToken: args.instrumentToken,
    entryTs: p.entryTs ?? ts,
    exitTs: ts,
    entryPrice: p.avgPrice,
    exitPrice: price,
    qty: closeQty,
    pnl,
  });

  p.qty -= closeQty;

  if (p.qty <= 0) {
    p.qty = 0;
    p.avgPrice = 0;
    p.entryTs = undefined;
  }

  POS.set(k, p);
}
