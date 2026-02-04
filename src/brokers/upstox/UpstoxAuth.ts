import axios from "axios";
import "dotenv/config";
import { tokenStore } from "../../storage/tokenStore";

export function getStoredToken() {
  const rec = tokenStore.get();
  return rec?.access_token ?? null;
}

export function upstoxConnectUrl() {
  const clientId = process.env.UPSTOX_CLIENT_ID!;
  const redirectUri = process.env.UPSTOX_REDIRECT_URI!;

  const url = new URL("https://api.upstox.com/v2/login/authorization/dialog");
  url.searchParams.set("response_type", "code");
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", redirectUri);

  return url.toString();
}

export async function exchangeCodeForToken(code: string) {
  try {
    const res = await axios.post(
      "https://api.upstox.com/v2/login/authorization/token",
      new URLSearchParams({
        code,
        client_id: process.env.UPSTOX_CLIENT_ID!,
        client_secret: process.env.UPSTOX_CLIENT_SECRET!,
        redirect_uri: process.env.UPSTOX_REDIRECT_URI!,
        grant_type: "authorization_code",
      }),
      {
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          "Accept": "application/json",
        },
        timeout: 10000,
      }
    );

    // Store token on disk
    tokenStore.set(res.data.access_token);
    console.log("Upstox token stored ✅ (disk)");

    // IMPORTANT: never return access_token to browser
    const { access_token, ...safe } = res.data;
    return safe;
  } catch (err: any) {
    console.log("TOKEN_EXCHANGE_FAILED_STATUS:", err?.response?.status);
    console.log("TOKEN_EXCHANGE_FAILED_BODY:", err?.response?.data);
    throw err;
  }
}
