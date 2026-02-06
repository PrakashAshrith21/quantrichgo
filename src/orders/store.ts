console.log("ORDER STORE LOADED", __filename);

export type OrderState =
  | "NEW"
  | "VALIDATED"
  | "RISK_PASSED"
  | "RISK_REJECTED"
  | "ACCEPTED"
  | "QUEUED"
  | "SENT_TO_BROKER"
  | "BROKER_ACK"
  | "BROKER_REJECTED"
  | "FAILED"
  | "OPEN"
  | "FILLED"
  | "CANCELLED"
  | "CANCEL_REQUESTED"
  | "CANCEL_FAILED";

export type OrderEvent = {
  at: string;
  state: OrderState;
  note?: string;
};

export type StoredOrder = {
  orderId: string;
  brokerOrderId?: string;
  state: OrderState;
  normalized: any;
  events: OrderEvent[];

  // who requested this order (strategy)
  strategyId?: string;
  lastSyncAt?: string;
lastSyncError?: string;
syncAttempts?: number;
};

// ✅ CRITICAL FIX:
// Ensure we always share the SAME ORDERS map even if module loads twice (nodemon/ts-node)
const g = globalThis as any;
const ORDERS: Map<string, StoredOrder> = g.__QX_ORDERS__ ?? new Map<string, StoredOrder>();
g.__QX_ORDERS__ = ORDERS;

export function createOrder(orderId: string, normalized: any, strategyId?: string): StoredOrder {
  const now = new Date().toISOString();
  const o: StoredOrder = {
    orderId,
    state: "NEW",
    normalized,
    strategyId,
    events: [{ at: now, state: "NEW" }],
  };
  ORDERS.set(orderId, o);
  return o;
}

export function transition(
  orderId: string,
  next: OrderState,
  note?: string,
  brokerOrderId?: string
) {
  const o = ORDERS.get(orderId);
  if (!o) throw new Error("ORDER_NOT_FOUND");

  o.state = next;
  if (brokerOrderId) o.brokerOrderId = brokerOrderId;

  o.events.push({ at: new Date().toISOString(), state: next, note });
  return o;
}

export function getOrder(orderId: string) {
  return ORDERS.get(orderId) ?? null;
}

export function listByState(state: OrderState) {
  return Array.from(ORDERS.values()).filter((o) => o.state === state);
}

export function listOrders() {
  return Array.from(ORDERS.values()).sort((a, b) =>
    (a.events?.[0]?.at ?? "").localeCompare(b.events?.[0]?.at ?? "")
  );
}

export function listInStates(states: OrderState[]) {
  const set = new Set(states);
  return Array.from(ORDERS.values()).filter((o) => set.has(o.state));
}
