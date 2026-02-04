import fs from "fs";
import path from "path";

const TRADES_FILE = path.join(process.cwd(), "paper.trades.json");
const POSITIONS_FILE = path.join(process.cwd(), "paper.positions.json");
const PRICES_FILE = path.join(process.cwd(), "paper.prices.json");

function readJson<T>(file: string, fallback: T): T {
  try {
    if (!fs.existsSync(file)) return fallback;
    const raw = fs.readFileSync(file, "utf8");
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(file: string, data: any) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2), "utf8");
}

export const paperFileStore = {
  files() {
    return { TRADES_FILE, POSITIONS_FILE, PRICES_FILE };
  },

  loadTrades<T>() {
    return readJson<T[]>(TRADES_FILE, []);
  },
  saveTrades<T>(trades: T[]) {
    writeJson(TRADES_FILE, trades);
  },

  loadPositions<T>() {
    return readJson<T[]>(POSITIONS_FILE, []);
  },
  savePositions<T>(positions: T[]) {
    writeJson(POSITIONS_FILE, positions);
  },

  loadPrices<T>() {
    return readJson<Record<string, T>>(PRICES_FILE, {});
  },
  savePrices<T>(prices: Record<string, T>) {
    writeJson(PRICES_FILE, prices);
  },
};
