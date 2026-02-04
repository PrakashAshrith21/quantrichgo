import { PaperTrade } from "./paperStore";

export function explainPaperTrade(t: PaperTrade) {
  const m: any = (t as any).meta ?? {};
  const fast = m.fastPeriod ?? "?";
  const slow = m.slowPeriod ?? "?";

  const base = {
    id: t.id,
    strategyId: t.strategyId,
    instrumentToken: t.instrumentToken,
    side: t.side,
    qty: t.qty,
    price: t.price,
    ts: t.ts,
  };

  // Reason fallback
  const reason = (t as any).reason ?? "";

  if (reason === "EMA_CROSS_UP" || t.side === "BUY") {
    return {
      ...base,
      title: "BUY signal executed",
      summary: `Bought because EMA(${fast}) crossed ABOVE EMA(${slow}).`,
      details: [
        `Previous relation: ${m.prevRel ?? "?"}`,
        `New relation: ${m.nextRel ?? "?"}`,
        `Fast EMA: ${num(m.nextFast)}`,
        `Slow EMA: ${num(m.nextSlow)}`,
        `Price: ₹${num(t.price)}`,
      ],
      meta: m,
    };
  }

  if (reason === "EMA_CROSS_DOWN" || t.side === "SELL") {
    return {
      ...base,
      title: "SELL signal executed",
      summary: `Sold because EMA(${fast}) fell BELOW EMA(${slow}).`,
      details: [
        `Previous relation: ${m.prevRel ?? "?"}`,
        `New relation: ${m.nextRel ?? "?"}`,
        `Fast EMA: ${num(m.nextFast)}`,
        `Slow EMA: ${num(m.nextSlow)}`,
        `Price: ₹${num(t.price)}`,
      ],
      meta: m,
    };
  }

  // Generic fallback
  return {
    ...base,
    title: "Trade executed",
    summary: reason || "Trade executed by strategy logic.",
    details: [],
    meta: m,
  };
}

function num(x: any) {
  const n = Number(x);
  return Number.isFinite(n) ? Number(n.toFixed(4)) : x ?? "?";
}
