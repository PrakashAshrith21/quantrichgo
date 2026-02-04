import {
  markTick,
  markLtpOk,
  markLtpNull,
  markError,
  setRunnerConfig,
  getRunnerHealth,
} from "../runner/health";

import { pushAlert } from "../alerts/alertsStore";
import { listStrategies } from "../strategies/store";
import { onCandle } from "../strategies/engine";
import { fetchUpstoxLtp, extractLtp } from "../brokers/upstox/UpstoxMarket";
import { canRun, recordFailure, recordSuccess, BackoffState } from "../runner/backoff";

let RUNNER_ON = false;
let TIMER: NodeJS.Timeout | null = null;

const INTERVAL_MS = 5000;

// per instrument backoff state
const BACKOFF = new Map<string, BackoffState>();

function getBackoff(instrumentToken: string): BackoffState {
  if (!BACKOFF.has(instrumentToken)) {
    BACKOFF.set(instrumentToken, { failures: 0, nextAllowedAt: 0 });
  }
  return BACKOFF.get(instrumentToken)!;
}

export function runnerStatus() {
  const h = getRunnerHealth();
  return { running: h.running, intervalMs: h.intervalMs };
}

export function startRunner() {
  if (RUNNER_ON) return;

  RUNNER_ON = true;

  setRunnerConfig({
    running: true,
    startedAt: new Date().toISOString(),
    intervalMs: INTERVAL_MS,
    lastError: undefined,
  });

  TIMER = setInterval(async () => {
    if (!RUNNER_ON) return;

    markTick();

    const enabled = listStrategies().filter((s) => s.enabled);

    // unique instruments only
    const instruments = Array.from(new Set(enabled.map((s) => s.instrumentToken)));

    for (const instrumentToken of instruments) {
      const st = getBackoff(instrumentToken);

      // if we are backing off, skip this instrument
      if (!canRun(st)) continue;

      try {
        const raw = await fetchUpstoxLtp(instrumentToken);
        const close = extractLtp(raw, instrumentToken);

        if (close == null) {
          markLtpNull();
          // null LTP is not a failure; just skip
          continue;
        }

        markLtpOk();
        recordSuccess(st);

        onCandle({
          instrumentToken,
          ts: new Date().toISOString(),
          open: close,
          high: close,
          low: close,
          close,
        });
      } catch (e: any) {
        const msg = e?.message ?? "LTP_FETCH_FAILED";
        markError(msg);

        const status = e?.response?.status;

        // Detect Upstox auth failure
        if (status === 401) {
          pushAlert({
            level: "ERROR",
            code: "UPSTOX_UNAUTHORIZED",
            message: "Upstox returned 401 Unauthorized",
            meta: {
              hint: "Reconnect /broker/upstox/connect (token expired) then start runner again",
              instrumentToken,
            },
          });

          stopRunner("STOPPED_AUTH_401");
          return;
        }

        // transient failure -> backoff
        const waitMs = recordFailure(st);

        pushAlert({
          level: "WARN",
          code: "RUNNER_BACKOFF",
          message: `Runner backing off ${Math.ceil(waitMs / 1000)}s for ${instrumentToken}`,
          meta: { instrumentToken, status, waitMs },
        });
      }
    }
  }, INTERVAL_MS);
}

export function stopRunner(reason: string = "STOPPED_MANUAL") {
  RUNNER_ON = false;
  if (TIMER) clearInterval(TIMER);
  TIMER = null;

  setRunnerConfig({ running: false, lastError: reason });
}
