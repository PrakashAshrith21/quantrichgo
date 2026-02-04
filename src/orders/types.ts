export type QxBroker = "UPSTOX";

export type QxSide = "BUY" | "SELL";
export type QxOrderType = "MARKET" | "LIMIT" | "SL" | "SL-M";
export type QxProduct = "I" | "D" | "CO" | "OCO";
export type QxValidity = "DAY" | "IOC";

export type QxOrderRequest = {
  broker: QxBroker;

  // instrument identifier (broker-specific for now)
  instrumentToken: string; // example: "NSE_EQ|INE669E01016"

  side: QxSide;
  qty: number;

  orderType: QxOrderType;
  product: QxProduct;
  validity: QxValidity;

  // required for LIMIT, optional for MARKET
  price?: number;

  // required for SL / SL-M
  triggerPrice?: number;

  // client idempotency
  clientOrderId?: string;

  // optional notes
  tag?: string;
};

export type QxOrderPreview = {
  ok: true;
  normalized: QxOrderRequest;
  warnings: string[];
  risk: {
    passed: boolean;
    reasons: string[];
  };
  brokerPayload: any; // what we'd send to broker (for now)
};

export type QxDryRunResult = {
  ok: true;
  orderId: string;
  status: "DRY_RUN_ACCEPTED";
  normalized: QxOrderRequest;
  createdAt: string;
};
