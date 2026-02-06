// src/strategies/engine.ts

import { executeTrade } from "./execute";
import { Candle, Strategy } from "./types";
import { listStrategies } from "./store";
import { ema } from "./indicators";

import { upsertLastPrice, getPaperPosition } from "../paper/paperStore";

import { recordCandle } from "./candleTape";
import { getRuntime, setRuntime } from "./runtime";
import { recordSignal } from "./signals";

const COOLDOWN_SECONDS = 5; // v1 safety

export function onCandle(c: Candle) {
  recordCandle(c);
  upsertLastPrice(c.instrumentToken, c.close);

  const strategies = listStrategies().filter(
    (s) => s.enabled && s.instrumentToken === c.instrumentToken
  );

  for (const s of strategies) {
    if (s.type === "EMA_CROSS") {
      runEmaCross(s, c).catch((e) => console.error("[strategy] EMA error:", e));
    }
  }
}

function relation(fast: number, slow: number): "ABOVE" | "BELOW" | "EQUAL" {
  if (fast > slow) return "ABOVE";
  if (fast < slow) return "BELOW";
  return "EQUAL";
}

function isInCooldown(rt: ReturnType<typeof getRuntime>): boolean {
  if (!rt.cooldownUntil) return false;
  return new Date(rt.cooldownUntil).getTime() > Date.now();
}

function startCooldown(strategyId: string) {
  const until = new Date(Date.now() + COOLDOWN_SECONDS * 1000).toISOString();
  setRuntime(strategyId, { cooldownUntil: until });
}

async function runEmaCross(s: Strategy, c: Candle) {
  const rt = getRuntime(s.id);

  // ✅ PAPER reconciliation (LIVE uses runtime only)
  if (s.executionMode !== "LIVE") {
    const pos = getPaperPosition(s.id, s.instrumentToken);
    const shouldInPositionPaper = (pos?.qty ?? 0) > 0;
    if (rt.inPosition !== shouldInPositionPaper) {
      setRuntime(s.id, { inPosition: shouldInPositionPaper });
    }
  }

  const prevFast = rt.lastFast;
  const prevSlow = rt.lastSlow;

  const nextFast = ema(rt.lastFast, c.close, s.fast);
  const nextSlow = ema(rt.lastSlow, c.close, s.slow);
  const nextRel = relation(nextFast, nextSlow);

  setRuntime(s.id, {
    lastFast: nextFast,
    lastSlow: nextSlow,
    lastTs: c.ts,
  });

  // first candle
  if (!rt.lastRelation) {
    setRuntime(s.id, { lastRelation: nextRel });
    return;
  }

  if (isInCooldown(rt)) {
    setRuntime(s.id, { lastRelation: nextRel });
    return;
  }

  const prevRel = rt.lastRelation;

  const crossUp = prevRel === "BELOW" && nextRel === "ABOVE";
  const crossDownOrNotAbove = nextRel !== "ABOVE";

  const inPosition =
    s.executionMode === "LIVE"
      ? Boolean(rt.inPosition)
      : Boolean(getPaperPosition(s.id, s.instrumentToken)?.qty);

  const metaBase = {
    type: s.type,
    instrumentToken: s.instrumentToken,
    fastPeriod: s.fast,
    slowPeriod: s.slow,
    prevRel: prevRel ?? null,
    nextRel,
    prevFast: prevFast ?? null,
    prevSlow: prevSlow ?? null,
    nextFast,
    nextSlow,
    candleTs: c.ts,
    candleClose: c.close,
  };

  // BUY
  if (!inPosition && crossUp) {
    recordSignal({
      strategyId: s.id,
      ts: c.ts,
      signal: "BUY",
      price: c.close,
      reason: `BUY: EMA(${s.fast}) crossed ABOVE EMA(${s.slow})`,
      meta: metaBase,
    });

    const execRes = await executeTrade({
      strategy: s,
      side: "BUY",
      price: c.close,
      reason: "EMA_CROSS_UP",
      meta: metaBase,
    });

    if (execRes?.ok) {
      setRuntime(s.id, {
        inPosition: true,
        lastSignal: "BUY",
        lastTs: c.ts,
        lastRelation: nextRel,
      });
      startCooldown(s.id);
      return;
    }
  }

  // SELL (exit whenever not above)
  if (inPosition && crossDownOrNotAbove) {
    recordSignal({
      strategyId: s.id,
      ts: c.ts,
      signal: "SELL",
      price: c.close,
      reason: `SELL: EMA(${s.fast}) fell BELOW/NOT ABOVE EMA(${s.slow})`,
      meta: metaBase,
    });

    const execRes = await executeTrade({
      strategy: s,
      side: "SELL",
      price: c.close,
      reason: "EMA_CROSS_DOWN",
      meta: metaBase,
    });

    if (execRes?.ok) {
      setRuntime(s.id, {
        inPosition: false,
        lastSignal: "SELL",
        lastTs: c.ts,
        lastRelation: nextRel,
      });
      startCooldown(s.id);
      return;
    }
  }

  setRuntime(s.id, { lastRelation: nextRel });
}
