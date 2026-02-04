import { emitAlert } from "../alerts/alertBus";

type RunnerHealth = {
  running: boolean;
  intervalMs: number;
  startedAt?: string;
  lastTickAt?: string;
  tickCount: number;
  lastError?: string;
  ltpNullStreak: number;
};

const HEALTH: RunnerHealth = {
  running: false,
  intervalMs: 5000,
  tickCount: 0,
  ltpNullStreak: 0,
};

let LAST_ERR: string | null = null;
let ERR_REPEAT = 0;

export function setRunnerConfig(patch: Partial<RunnerHealth>) {
  Object.assign(HEALTH, patch);
}

export function getRunnerHealth() {
  return HEALTH;
}

export function markTick() {
  HEALTH.tickCount += 1;
  HEALTH.lastTickAt = new Date().toISOString();
}

export function markLtpOk() {
  // reset null streak
  if (HEALTH.ltpNullStreak >= 3) {
    emitAlert("INFO", "LTP_RECOVERED", "LTP recovered after null streak", {
      prevNullStreak: HEALTH.ltpNullStreak,
    });
  }
  HEALTH.ltpNullStreak = 0;
}

export function markLtpNull() {
  HEALTH.ltpNullStreak += 1;

  // alert if repeated nulls (usually market data issue or mapping bug)
  if (HEALTH.ltpNullStreak === 5) {
    emitAlert("WARN", "LTP_NULL_STREAK", "LTP returned null 5 times in a row", {
      ltpNullStreak: HEALTH.ltpNullStreak,
    });
  }
}

export function markError(msg: string) {
  HEALTH.lastError = msg;

  // repeating error detector
  if (msg === LAST_ERR) ERR_REPEAT += 1;
  else {
    LAST_ERR = msg;
    ERR_REPEAT = 1;
  }

  if (ERR_REPEAT === 3) {
    emitAlert("ERROR", "RUNNER_ERROR_REPEATING", `Runner error repeating: ${msg}`, {
      repeats: ERR_REPEAT,
    });
  }

  // special: auth broken (Upstox 401)
  if (msg.includes("401")) {
    emitAlert("ERROR", "UPSTOX_UNAUTHORIZED", "Upstox returned 401 Unauthorized", {
      hint: "Reconnect /broker/upstox/connect or verify Authorization header uses Bearer token",
    });
  }
}
