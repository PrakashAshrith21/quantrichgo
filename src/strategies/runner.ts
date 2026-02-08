// src/strategies/runner.ts
import {
  markTick,
  markLtpOk,
  markLtpNull,
  markError,
  setRunnerConfig,
  getRunnerHealth,
} from "../runner/health";

import { pushAlert } from "../alerts/alertsStore";
import { listStrategies } from "./store";
import { onCandle } from "./engine";
import { fetchUpstoxLtp, extractLtp } from "../brokers/upstox/UpstoxMarket";
import { canRun, recordFailure, recordSuccess, BackoffState } from "./backoff";

import { onBeastSpotTick } from "./beastMon/liveBeastRuntime";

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
          continue;
        }

        markLtpOk();
        recordSuccess(st);

        const tsIso = new Date().toISOString();

        // Existing pipeline
        onCandle({
          instrumentToken,
          ts: tsIso,
          open: close,
          high: close,
          low: close,
          close,
        });

        // ✅ Beast hook: only for configured SPOT instrument token
        const beastSpot = String(process.env.BEAST_SPOT_INSTRUMENT_TOKEN || "");
        if (beastSpot && instrumentToken === beastSpot) {
          try {
            await onBeastSpotTick({
              spotInstrumentToken: instrumentToken,
              ltp: close,
              tsIso,
            });
          } catch (e: any) {
            // Beast must never crash runner
            pushAlert({
              level: "WARN",
              code: "BEAST_RUNTIME_ERROR",
              message: e?.message ?? "Beast runtime failed",
              meta: { instrumentToken },
            });
          }
        }
      } catch (e: any) {
        const msg = e?.message ?? "LTP_FETCH_FAILED";
        markError(msg);

        const status = e?.response?.status;

        if (status === 401) {
          pushAlert({
            level: "ERROR",
            code: "UPSTOX_UNAUTHORIZED",
            message: "Upstox returned 401 Unauthorized",
            meta: {
              hint: "Set token via /admin/upstox/token then start runner again",
              instrumentToken,
            },
          });

          stopRunner("STOPPED_AUTH_401");
          return;
        }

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
