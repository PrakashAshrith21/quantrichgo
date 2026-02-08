// src/strategies/beastMon/beastStore.ts
import fs from "fs";
import path from "path";

type BeastState = {
  version: 1;
  lastEntryDayKeyIST?: string; // YYYY-MM-DD
  lastEntryTs?: string;        // ISO
  lastSelectedToken?: string;
  updatedAt: string;
};

const STATE: BeastState = {
  version: 1,
  updatedAt: new Date().toISOString(),
};

function filePath() {
  const p = process.env.BEAST_STATE_FILE || "data/beast_mon_state.json";
  return path.isAbsolute(p) ? p : path.join(process.cwd(), p);
}

function ensureDir(fp: string) {
  fs.mkdirSync(path.dirname(fp), { recursive: true });
}

function atomicWrite(fp: string, obj: any) {
  ensureDir(fp);
  const tmp = fp + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(obj, null, 2), "utf8");
  fs.renameSync(tmp, fp);
}

export function initBeastStore() {
  const fp = filePath();
  try {
    if (!fs.existsSync(fp)) return;
    const raw = fs.readFileSync(fp, "utf8");
    const parsed = JSON.parse(raw);
    if (parsed?.version === 1) {
      Object.assign(STATE, parsed);
    }
  } catch {
    // ignore; fail-open for state (won't block trading)
  }
}

export function getBeastState(): BeastState {
  return { ...STATE };
}

export function setBeastEntry(args: { dayKeyIST: string; ts: string; token: string }) {
  STATE.lastEntryDayKeyIST = args.dayKeyIST;
  STATE.lastEntryTs = args.ts;
  STATE.lastSelectedToken = args.token;
  STATE.updatedAt = new Date().toISOString();
  try {
    atomicWrite(filePath(), STATE);
  } catch {
    // ignore
  }
}
