// src/routes/beastMon.ts
import { FastifyInstance } from "fastify";
import { ok, fail } from "../http/response";
import { scanBeastMon } from "../strategies/beastMon/beastEngine";
import { getBeastState } from "../strategies/beastMon/beastStore";
import { initUpstoxInstrumentsBFO } from "../brokers/upstox/UpstoxInstrumentsBFO";
import { resolveSensexAtmCe } from "../strategies/beastMon/sensexAtmCeResolver";

export async function beastMonRoutes(app: FastifyInstance) {
  app.get("/beast/mon/state", async () => {
    return ok({ ts: new Date().toISOString(), state: getBeastState() });
  });

  app.post("/beast/mon/scan", async (req: any, reply) => {
    try {
      const body = req.body ?? {};
      const decision = await scanBeastMon({
        now: body.now,
        close: body.close,
        superTrend: body.superTrend,
        ema30: body.ema30,
      });
      return ok({ ts: new Date().toISOString(), decision });
    } catch (e: any) {
      return reply.code(400).send(fail("BEAST_SCAN_FAILED", e?.message ?? "Failed"));
    }
  });

  // ✅ Debug: verify instruments master + ATM resolver
  app.get("/beast/mon/atm-preview", async (req: any, reply) => {
    try {
      const load = await initUpstoxInstrumentsBFO();
      const spot = Number(req.query?.spot ?? 80500);
      const nowIso = req.query?.now ? String(req.query.now) : undefined;
      const now = nowIso ? new Date(nowIso) : new Date();

      const r = resolveSensexAtmCe({ now, spot });

      return ok({
        ts: new Date().toISOString(),
        instruments: load,
        resolver: r,
      });
    } catch (e: any) {
      return reply.code(400).send(fail("ATM_PREVIEW_FAILED", e?.message ?? "Failed"));
    }
  });
}
