import { QxFunds, QxHolding, QxProfile, QxPosition } from "../types";

export function mapUpstoxProfile(raw: any): QxProfile {
  const d = raw?.data ?? raw; // handle both wrapped/unwrapped
  return {
    broker: "UPSTOX",
    userId: String(d.user_id ?? ""),
    userName: String(d.user_name ?? ""),
    email: String(d.email ?? ""),
    isActive: Boolean(d.is_active),
    exchanges: Array.isArray(d.exchanges) ? d.exchanges : [],
    products: Array.isArray(d.products) ? d.products : [],
    orderTypes: Array.isArray(d.order_types) ? d.order_types : [],
    userType: String(d.user_type ?? ""),
    poa: Boolean(d.poa),
    ddpi: Boolean(d.ddpi),
  };
}

function safeNum(x: any): number {
  const n = Number(x);
  return Number.isFinite(n) ? n : 0;
}

export function mapUpstoxFunds(raw: any): QxFunds {
  const d = raw?.data ?? raw;
  const eq = d?.equity ?? {};
  const co = d?.commodity ?? {};

  return {
    broker: "UPSTOX",
    equity: {
      available: safeNum(eq.available_margin),
      used: safeNum(eq.used_margin),
      payin: safeNum(eq.payin_amount),
      span: safeNum(eq.span_margin),
      exposure: safeNum(eq.exposure_margin),
      adhoc: safeNum(eq.adhoc_margin),
      notionalCash: safeNum(eq.notional_cash),
    },
    commodity: {
      available: safeNum(co.available_margin),
      used: safeNum(co.used_margin),
      payin: safeNum(co.payin_amount),
      span: safeNum(co.span_margin),
      exposure: safeNum(co.exposure_margin),
      adhoc: safeNum(co.adhoc_margin),
      notionalCash: safeNum(co.notional_cash),
    },
  };
}

export function mapUpstoxHoldings(raw: any): QxHolding[] {
  const arr = raw?.data ?? raw;
  if (!Array.isArray(arr)) return [];

  return arr.map((h: any) => ({
    broker: "UPSTOX",
    symbol: String(h.trading_symbol ?? h.tradingsymbol ?? ""),
    exchange: String(h.exchange ?? ""),
    instrumentToken: String(h.instrument_token ?? ""),
    isin: h.isin ? String(h.isin) : undefined,
    qty: safeNum(h.quantity),
    avgPrice: safeNum(h.average_price),
    lastPrice: safeNum(h.last_price),
    pnl: safeNum(h.pnl),
    dayChangePct: h.day_change_percentage != null ? safeNum(h.day_change_percentage) : undefined,
  }));
}

export function mapUpstoxPositions(raw: any): QxPosition[] {
  const arr = raw?.data ?? raw;
  if (!Array.isArray(arr)) return [];

  return arr.map((p: any) => ({
    broker: "UPSTOX",
    symbol: String(p.trading_symbol ?? p.tradingsymbol ?? ""),
    exchange: String(p.exchange ?? ""),
    instrumentToken: String(p.instrument_token ?? ""),
    product: String(p.product ?? ""),
    qty: safeNum(p.quantity ?? p.net_quantity ?? 0),
    avgPrice: safeNum(p.average_price ?? p.buy_average_price ?? 0),
    lastPrice: safeNum(p.last_price ?? 0),
    pnl: safeNum(p.pnl ?? 0),
  }));
}
