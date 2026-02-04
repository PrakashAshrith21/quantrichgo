import axios from "axios";
import { tokenStore } from "../../storage/tokenStore";

function getAccessToken(): string {
  const rec = tokenStore.get();
  const tok = rec?.access_token;
  if (!tok) throw new Error("UPSTOX_TOKEN_NOT_CONNECTED");
  return tok;
}

// ✅ Core (non-trading) APIs: profile/funds/holdings/order details etc.
export function upstoxCore() {
  const accessToken = getAccessToken();
  return axios.create({
    baseURL: "https://api.upstox.com/v2",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: "application/json",
    },
    timeout: 15000,
  });
}

// ✅ Trading APIs: place/cancel/modify
export function upstoxTrade() {
  const accessToken = getAccessToken();
  return axios.create({
    baseURL: "https://api-hft.upstox.com/v2",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: "application/json",
    },
    timeout: 15000,
  });
}
