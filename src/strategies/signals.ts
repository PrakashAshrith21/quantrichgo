import crypto from "crypto";
import fs from "fs";
import path from "path";

export type StrategySignal = {
  id: string;
  strategyId: string;
  ts: string;
  signal: "BUY" | "SELL" | "HOLD";
  price?: number;
  reason?: string;
  meta?: any;
};

const FILE = path.join(process.cwd(), "strategy.signals.json");

let SIGNALS: StrategySignal[] = [];

// load on boot
if (fs.existsSync(FILE)) {
  try {
    SIGNALS = JSON.parse(fs.readFileSync(FILE, "utf8"));
  } catch {
    SIGNALS = [];
  }
}

function persist() {
  fs.writeFileSync(FILE, JSON.stringify(SIGNALS, null, 2));
}

export function recordSignal(input: Omit<StrategySignal, "id">) {
  const s: StrategySignal = {
    id: "sg_" + crypto.randomBytes(6).toString("hex"),
    ...input,
  };

  SIGNALS.push(s);
  persist();

  return s;
}

export function listSignals(strategyId?: string) {
  if (!strategyId) return SIGNALS.slice().reverse();
  return SIGNALS.filter((s) => s.strategyId === strategyId).reverse();
}
