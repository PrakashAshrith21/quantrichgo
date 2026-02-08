import fs from "fs";
import path from "path";

const FILE = path.join(process.cwd(), "data", "live_trades.jsonl");

function ensure() {
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
}

export function appendLiveTradeToFile(trade: any) {
  ensure();
  fs.appendFileSync(FILE, JSON.stringify(trade) + "\n");
}

export function readLiveTradesFromFile(): any[] {
  if (!fs.existsSync(FILE)) return [];
  return fs
    .readFileSync(FILE, "utf8")
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l));
}
