import axios from "axios";

export type SubmitLiveOrderArgs = {
  broker: "UPSTOX";
  instrumentToken: string;
  side: "BUY" | "SELL";
  qty: number;
  price: number;

  // optional (we may use it later for journaling / linking)
  strategyId?: string;
};

export async function submitLiveOrderFromStrategy(a: SubmitLiveOrderArgs) {
  // Calls your existing /orders/place route
  const res = await axios.post("http://localhost:3000/orders/place", {
    broker: a.broker,
    instrumentToken: a.instrumentToken,
    side: a.side,
    qty: a.qty,

    orderType: "LIMIT",
    product: "D",
    validity: "DAY",
    price: a.price,

    // optional passthrough (won't break validate if backend ignores unknown fields)
    strategyId: a.strategyId,
  });

  return res.data;
}
