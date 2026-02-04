import { upstoxCore } from "./UpstoxClient";

export async function fetchUpstoxLtp(instrumentToken: string) {
  const api = upstoxCore();

  const res = await api.get("/market-quote/ltp", {
    // Upstox expects instrument_key, but response keys are not the same
    params: { instrument_key: instrumentToken },
    headers: { Accept: "application/json" },
  });

  return res.data;
}

// ✅ Robust extractor: Upstox returns keys like "NSE_EQ:IDEA"
export function extractLtp(raw: any, instrumentToken: string): number | null {
  const data = raw?.data;
  if (!data || typeof data !== "object") return null;

  // 1) Try direct key (in case Upstox ever returns it this way)
  const direct = data?.[instrumentToken];
  const directLtp = Number(direct?.last_price);
  if (Number.isFinite(directLtp)) return directLtp;

  // 2) Search any entry whose instrument_token matches our instrumentToken
  for (const k of Object.keys(data)) {
    const item = data[k];
    if (item?.instrument_token === instrumentToken) {
      const ltp = Number(item?.last_price);
      return Number.isFinite(ltp) ? ltp : null;
    }
  }

  // 3) Fallback: first item (only if single instrument requested)
  const firstKey = Object.keys(data)[0];
  if (firstKey) {
    const ltp = Number(data[firstKey]?.last_price);
    return Number.isFinite(ltp) ? ltp : null;
  }

  return null;
}
