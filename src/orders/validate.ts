import { z } from "zod";
import { QxOrderRequest } from "./types";

const OrderSchema = z.object({
  broker: z.literal("UPSTOX"),

  instrumentToken: z.string().min(3),

  side: z.enum(["BUY", "SELL"]),
  qty: z.number().int().positive(),

  orderType: z.enum(["MARKET", "LIMIT", "SL", "SL-M"]),
  product: z.enum(["I", "D", "CO", "OCO"]),
  validity: z.enum(["DAY", "IOC"]),

  price: z.number().positive().optional(),
  triggerPrice: z.number().positive().optional(),

  clientOrderId: z.string().min(3).optional(),
  tag: z.string().max(64).optional(),
});

export function validateOrder(input: any): QxOrderRequest {
  const parsed = OrderSchema.parse(input);

  // semantic rules
  if (parsed.orderType === "LIMIT" && !parsed.price) {
    throw new Error("LIMIT_REQUIRES_PRICE");
  }
  if ((parsed.orderType === "SL" || parsed.orderType === "SL-M") && !parsed.triggerPrice) {
    throw new Error("SL_REQUIRES_TRIGGER_PRICE");
  }
  if (parsed.orderType === "MARKET" && parsed.price) {
    // ignore price in market
    delete (parsed as any).price;
  }

  return parsed;
}
