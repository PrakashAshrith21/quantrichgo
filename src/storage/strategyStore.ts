import fs from "fs";
import path from "path";
import { Strategy } from "../strategies/types";

const FILE = path.join(process.cwd(), "strategies.json");

function safeRead(): Strategy[] {
  try {
    if (!fs.existsSync(FILE)) return [];
    const raw = fs.readFileSync(FILE, "utf8");
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? (arr as Strategy[]) : [];
  } catch {
    return [];
  }
}

function safeWrite(arr: Strategy[]) {
  fs.writeFileSync(FILE, JSON.stringify(arr, null, 2), "utf8");
}

export const strategyFileStore = {
  load(): Strategy[] {
    return safeRead();
  },
  save(all: Strategy[]) {
    safeWrite(all);
  },
  filePath() {
    return FILE;
  },
};
