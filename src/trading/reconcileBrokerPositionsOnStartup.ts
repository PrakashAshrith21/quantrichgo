// src/trading/reconcileBrokerPositionsOnStartup.ts

import { fetchUpstoxShortTermPositions } from "../brokers/upstox/UpstoxPositions";
import { setLivePositionsFromBrokerSnapshot } from "./livePositionStore";

export async function reconcileBrokerPositionsOnStartup() {
  const brokerPositions = await fetchUpstoxShortTermPositions();

  const snapshot = brokerPositions
    .filter((p) => Number.isFinite(p.qty) && p.qty !== 0)
    .map((p) => ({
      instrumentToken: String(p.instrumentToken),
      qty: Number(p.qty),
      avgPrice: Number(p.avgPrice),
      entryTs: new Date().toISOString(),
    }));

  setLivePositionsFromBrokerSnapshot({
    strategyId: "BROKER",
    positions: snapshot,
  });

  return {
    total: brokerPositions.length,
    active: snapshot.length,
    preview: snapshot.slice(0, 20),
  };
}
