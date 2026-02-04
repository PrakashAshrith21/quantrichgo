export type BackoffState = {
  failures: number;
  nextAllowedAt: number;
};

const BASE_DELAY = 2000;   // 2s
const MAX_DELAY = 60000;  // 60s

export function canRun(state: BackoffState): boolean {
  return Date.now() >= state.nextAllowedAt;
}

export function recordSuccess(state: BackoffState) {
  state.failures = 0;
  state.nextAllowedAt = 0;
}

export function recordFailure(state: BackoffState): number {
  state.failures += 1;

  const delay = Math.min(
    BASE_DELAY * Math.pow(2, state.failures - 1),
    MAX_DELAY
  );

  state.nextAllowedAt = Date.now() + delay;

  return delay;
}
