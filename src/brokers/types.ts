export type BrokerName = "UPSTOX";

export type QxProfile = {
  broker: BrokerName;
  userId: string;
  userName: string;
  email: string;
  isActive: boolean;
  exchanges: string[];
  products: string[];
  orderTypes: string[];
  userType: string;
  poa: boolean;
  ddpi: boolean;
};

export type QxFunds = {
  broker: BrokerName;
  equity: {
    available: number;
    used: number;
    payin: number;
    span: number;
    exposure: number;
    adhoc: number;
    notionalCash: number;
  };
  commodity: {
    available: number;
    used: number;
    payin: number;
    span: number;
    exposure: number;
    adhoc: number;
    notionalCash: number;
  };
};

export type QxHolding = {
  broker: BrokerName;
  symbol: string;            // ex: IDEA
  exchange: string;          // ex: NSE
  instrumentToken: string;   // broker instrument key
  isin?: string;
  qty: number;
  avgPrice: number;
  lastPrice: number;
  pnl: number;
  dayChangePct?: number;
};

export type QxPosition = {
  broker: BrokerName;
  symbol: string;
  exchange: string;
  instrumentToken: string;
  product: string;
  qty: number;
  avgPrice: number;
  lastPrice: number;
  pnl: number;
};
