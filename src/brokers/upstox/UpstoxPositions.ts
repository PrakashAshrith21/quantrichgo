// src/brokers/upstox/UpstoxPositions.ts
import { mapUpstoxPositions } from "./UpstoxMapper";

/**
 * Fetch broker positions from Upstox REST.
 * Uses UPSTOX_ACCESS_TOKEN from environment (simple + reliable for now).
 *
 * Endpoint: /v2/portfolio/short-term-positions
 */
export async function fetchUpstoxShortTermPositions(): Promise<
  Array<{
    broker: "UPSTOX";
    symbol: string;
    exchange: string;
    instrumentToken: string;
    product: string;
    qty: number;
    avgPrice: number;
    lastPrice: number;
    pnl: number;
  }>
> {
  const token = process.env.UPSTOX_ACCESS_TOKEN;

  if (!token) {
    throw new Error("UPSTOX_ACCESS_TOKEN missing in .env (needed for startup reconciliation)");
  }

  const url = "https://api.upstox.com/v2/portfolio/short-term-positions";

  const res = await fetch(url, {
    method: "GET",
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
  });

  const data = await res.json();

  if (!res.ok) {
    // Upstox error shapes vary
    throw new Error(`Upstox positions fetch failed: HTTP ${res.status} ${JSON.stringify(data)}`);
  }

  return mapUpstoxPositions(data);
}
