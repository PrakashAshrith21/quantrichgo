import { upstoxTrade } from "./UpstoxClient";
import { buildUpstoxPayload } from "../../orders/brokerPayload";
import { QxOrderRequest } from "../../orders/types";

export async function placeUpstoxOrder(order: QxOrderRequest) {
  const api = upstoxTrade();
  const payload = buildUpstoxPayload(order);

  const res = await api.post("/order/place", payload);
  return res.data;
}
