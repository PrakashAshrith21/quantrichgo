import { upstoxTrade } from "./UpstoxClient";

export async function cancelUpstoxOrder(orderId: string) {
  const api = upstoxTrade();

  const res = await api.delete("/order/cancel", {
    params: { order_id: orderId },
    headers: { Accept: "application/json" },
  });

  return res.data;
}
