import { ok, fail } from "../http/response";
import {
  mapUpstoxProfile,
  mapUpstoxFunds,
  mapUpstoxHoldings,
  mapUpstoxPositions,
} from "../brokers/upstox/UpstoxMapper";

import { upstoxCore } from "../brokers/upstox/UpstoxClient";
import fs from "fs";
import path from "path";
import { FastifyInstance } from "fastify";
import {
  upstoxConnectUrl,
  exchangeCodeForToken,
  getStoredToken,
} from "../brokers/upstox/UpstoxAuth";

export async function upstoxRoutes(app: FastifyInstance) {
  // 1) Go to Upstox login page
  app.get("/broker/upstox/connect", async (_req, reply) => {
    const url = upstoxConnectUrl();
    return reply.redirect(url);
  });

  // 2) Upstox sends back ?code=....
  app.get("/broker/upstox/callback", async (req: any, reply) => {
    const code = req.query?.code;
    if (!code) return reply.code(400).send({ ok: false, error: "Missing code" });

    const tokenData = await exchangeCodeForToken(String(code));
    return reply.send({ ok: true, message: "Upstox connected ✅", tokenInfo: tokenData });
  });

  // 3) Simple check if token exists
  app.get("/broker/upstox/status", async () => {
    const token = getStoredToken();
    console.log("STATUS TOKEN LEN:", token?.length);
    return { ok: true, hasToken: !!token };
  });

  app.get("/broker/upstox/debug", async () => {
    return {
      clientId: process.env.UPSTOX_CLIENT_ID,
      redirectUri: process.env.UPSTOX_REDIRECT_URI,
    };
  });

  app.get("/broker/upstox/where", async () => {
    return {
      cwd: process.cwd(),
      envKeys: Object.keys(process.env).filter(
        (k) => k.startsWith("UPSTOX") || k === "PORT"
      ),
    };
  });

  app.get("/broker/upstox/token-debug", async () => {
    const file = path.join(process.cwd(), "upstox.token.json");
    const exists = fs.existsSync(file);
    let tokenLen = 0;

    if (exists) {
      const raw = fs.readFileSync(file, "utf8");
      const obj = JSON.parse(raw);
      tokenLen = (obj?.access_token || "").length;
    }

    return {
      cwd: process.cwd(),
      file,
      exists,
      tokenLen,
    };
  });

  app.get("/broker/upstox/profile", async (_req, reply) => {
    try {
      const api = upstoxCore();
      const res = await api.get("/user/profile");
      return ok(mapUpstoxProfile(res.data));
    } catch (e: any) {
      return reply.code(401).send(fail("UPSTOX_PROFILE_FAILED", e?.message ?? "Failed"));
    }
  });

  app.get("/broker/upstox/funds", async (_req, reply) => {
    try {
      const api = upstoxCore();
      const res = await api.get("/user/get-funds-and-margin");
      return ok(mapUpstoxFunds(res.data?.data));
    } catch (e: any) {
      return reply.code(401).send(fail("UPSTOX_FUNDS_FAILED", e?.message ?? "Failed"));
    }
  });

  app.get("/broker/upstox/holdings", async (_req, reply) => {
    try {
      const api = upstoxCore();
      const res = await api.get("/portfolio/long-term-holdings");
      return ok(mapUpstoxHoldings(res.data?.data));
    } catch (e: any) {
      return reply.code(401).send(fail("UPSTOX_HOLDINGS_FAILED", e?.message ?? "Failed"));
    }
  });

  app.get("/broker/upstox/positions", async (_req, reply) => {
    try {
      const api = upstoxCore();
      const res = await api.get("/portfolio/short-term-positions");
      return ok(mapUpstoxPositions(res.data?.data));
    } catch (e: any) {
      return reply.code(401).send(fail("UPSTOX_POSITIONS_FAILED", e?.message ?? "Failed"));
    }
  });
  app.get("/broker/upstox/validate", async (_req, reply) => {
  try {
    const api = upstoxCore();
    const res = await api.get("/user/profile");
    return ok({ valid: true, profile: res.data?.data ?? res.data });
  } catch (e: any) {
    const status = e?.response?.status;

    if (status === 401) {
      return reply.code(401).send(
        fail(
          "UPSTOX_TOKEN_EXPIRED",
          "Upstox token is invalid/expired. Open /broker/upstox/connect to login again."
        )
      );
    }

    return reply.code(400).send(fail("UPSTOX_VALIDATE_FAILED", e?.message ?? "Failed"));
  }
});
}
