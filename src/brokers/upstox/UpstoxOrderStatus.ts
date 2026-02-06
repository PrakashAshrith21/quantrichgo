// src/brokers/upstox/UpstoxOrderStatus.ts
import { upstoxCore } from "./UpstoxClient";

export async function fetchUpstoxOrderStatus(orderId: string) {
  if (!orderId) throw new Error("UPSTOX_STATUS_BAD_ORDER_ID");

  const api = upstoxCore();

  try {
    const res = await api.get("/order/details", {
      params: { order_id: orderId },
      headers: { Accept: "application/json" },
    });

    return res.data;
  } catch (e: any) {
    const status = e?.response?.status;
    const body = e?.response?.data;
    const msg =
      body?.message ||
      body?.error ||
      e?.message ||
      "UPSTOX_STATUS_FETCH_FAILED";

    throw new Error(`UPSTOX_STATUS_${status ?? "ERR"}: ${msg}`);
  }
}
