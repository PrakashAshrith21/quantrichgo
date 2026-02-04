import { setRuntime } from "./runtime";

export function onStrategyLiveFill(args: {
  strategyId: string;
  side: "BUY" | "SELL";
  ts: string;
}) {
  // LONG_ONLY v1:
  if (args.side === "BUY") {
    setRuntime(args.strategyId, { inPosition: true, lastSignal: "BUY", lastTs: args.ts });
  } else {
    setRuntime(args.strategyId, { inPosition: false, lastSignal: "SELL", lastTs: args.ts });
  }
}
