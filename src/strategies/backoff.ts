export type BackoffState = {
  failures: number;
  nextAllowedAt: number; // epoch ms
};

export function nextBackoffMs(failures: number) {
  // 1s, 2s, 4s, 8s ... max 60s
  const base = Math.min(60000, 1000 * Math.pow(2, Math.max(0, failures - 1)));
  // small jitter (0..250ms)
  const jitter = Math.floor(Math.random() * 250);
  return base + jitter;
}

export function canRun(state: BackoffState) {
  return Date.now() >= state.nextAllowedAt;
}

export function recordFailure(state: BackoffState) {
  state.failures += 1;
  const wait = nextBackoffMs(state.failures);
  state.nextAllowedAt = Date.now() + wait;
  return wait;
}

export function recordSuccess(state: BackoffState) {
  state.failures = 0;
  state.nextAllowedAt = 0;
}
