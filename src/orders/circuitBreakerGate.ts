// src/orders/circuitBreakerGate.ts
import { assertCircuitBreakerAllowed } from "../risk/circuitBreaker";

export function assertBreakerAllowed() {
  assertCircuitBreakerAllowed();
}
