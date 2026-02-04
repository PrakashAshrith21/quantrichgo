import { upstoxCore } from "./UpstoxClient";

export async function fetchUpstoxOrderStatus(orderId: string) {
  const api = upstoxCore();

  const res = await api.get("/order/details", {
    params: { order_id: orderId },
    headers: { Accept: "application/json" },
  });

  return res.data;
}
