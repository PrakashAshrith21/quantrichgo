// src/routes/adminUpstoxToken.ts
import { FastifyInstance } from "fastify";
import { ok } from "../http/response";
import { requireAdmin } from "../security/adminGuard";
import { getUpstoxTokenStatus, setUpstoxAccessToken } from "../brokers/upstox/UpstoxTokenProvider";

export async function adminUpstoxTokenRoutes(app: FastifyInstance) {
  // Status
  app.get("/admin/upstox/token", async (req: any) => {
    requireAdmin(req);
    return ok({ ts: new Date().toISOString(), status: getUpstoxTokenStatus() });
  });

  // Set token
  app.post("/admin/upstox/token", async (req: any) => {
    requireAdmin(req);

    const token = String(req.body?.accessToken ?? "").trim();
    if (!token) {
      const err: any = new Error("Body must include { accessToken: '...' }");
      err.statusCode = 400;
      throw err;
    }

    const saved = setUpstoxAccessToken(token, { source: "ADMIN_SET" });
    return ok({
      ts: new Date().toISOString(),
      saved: { savedAt: saved.savedAt, expiresAt: saved.expiresAt },
    });
  });
}
