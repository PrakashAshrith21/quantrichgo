// src/brokers/upstox/UpstoxEmergency.ts
import { getUpstoxAccessTokenOrThrow } from "./UpstoxTokenProvider";

async function upstoxFetch(method: "POST" | "DELETE", url: string) {
  const token = getUpstoxAccessTokenOrThrow();

  const res = await fetch(url, {
    method,
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
  });

  const text = await res.text();
  let data: any = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { raw: text };
  }

  if (!res.ok) {
    const err: any = new Error(`Upstox emergency call failed ${res.status}`);
    err.statusCode = res.status;
    err.details = data;
    throw err;
  }

  return data;
}

/**
 * Cancel ALL open/pending orders (bulk).
 * Docs: DELETE https://api.upstox.com/v2/order/multi/cancel :contentReference[oaicite:3]{index=3}
 */
export async function upstoxCancelAllOpenOrders() {
  return upstoxFetch("DELETE", "https://api.upstox.com/v2/order/multi/cancel");
}

/**
 * Exit ALL open positions (bulk).
 * Docs: POST https://api.upstox.com/v2/order/positions/exit :contentReference[oaicite:4]{index=4}
 * Note: works only during market hours; Upstox may return an error outside market hours.
 */
export async function upstoxExitAllPositions() {
  return upstoxFetch("POST", "https://api.upstox.com/v2/order/positions/exit");
}
