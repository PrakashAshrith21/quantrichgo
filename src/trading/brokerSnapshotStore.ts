// src/trading/brokerSnapshotStore.ts

export type BrokerSnapshotPosition = {
  broker: "UPSTOX";
  source: "POSITIONS" | "HOLDINGS";
  instrumentToken: string;
  symbol?: string;
  exchange?: string;
  product?: string;
  qty: number;
  avgPrice: number;
  ts: string;
};

let SNAPSHOT: BrokerSnapshotPosition[] = [];
let LAST_SYNC: { ts: string; broker: "UPSTOX" } | null = null;

export function setBrokerSnapshot(positions: BrokerSnapshotPosition[]) {
  SNAPSHOT = positions;
  LAST_SYNC = { ts: new Date().toISOString(), broker: "UPSTOX" };
}

export function getBrokerSnapshot() {
  return {
    lastSync: LAST_SYNC,
    positions: [...SNAPSHOT],
  };
}
