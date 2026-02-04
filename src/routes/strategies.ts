import { FastifyInstance } from "fastify";
import crypto from "crypto";
import { z } from "zod";

import { ok, fail } from "../http/response";
import { addStrategy, getStrategy, listStrategies, updateStrategy } from "../strategies/store";
import { Strategy } from "../strategies/types";

const CreateStrategySchema = z.object({
  name: z.string().min(2),
  type: z.literal("EMA_CROSS"),
  side: z.literal("LONG_ONLY"),
  instrumentToken: z.string().min(5),
  qty: z.number().int().positive(),

  fast: z.number().int().min(2),
  slow: z.number().int().min(3),

  enabled: z.boolean().optional().default(false),

  // ✅ default to PAPER
  executionMode: z.enum(["PAPER", "LIVE"]).optional().default("PAPER"),
});

const PatchStrategySchema = z.object({
  name: z.string().min(2).optional(),
  enabled: z.boolean().optional(),
  qty: z.number().int().positive().optional(),
  fast: z.number().int().min(2).optional(),
  slow: z.number().int().min(3).optional(),
});

export async function strategyRoutes(app: FastifyInstance) {
  // list
  app.get("/strategies", async () => {
    return ok(listStrategies());
  });

  // get by id
  app.get("/strategies/:id", async (req: any, reply) => {
    const id = String(req.params.id);
    const s = getStrategy(id);
    if (!s) return reply.code(404).send(fail("STRATEGY_NOT_FOUND", "No such strategy"));
    return ok(s);
  });

  // create
  app.post("/strategies", async (req: any, reply) => {
    try {
      const input = CreateStrategySchema.parse(req.body);

      const now = new Date().toISOString();
      const id = "st_" + crypto.randomBytes(6).toString("hex");

      const s: Strategy = {
        id,
        name: input.name,
        type: input.type,
        side: input.side,
        instrumentToken: input.instrumentToken,
        qty: input.qty,
        fast: input.fast,
        slow: input.slow,
        enabled: input.enabled ?? false,
        executionMode: input.executionMode ?? "PAPER",
        createdAt: now,
        updatedAt: now,
      };

      addStrategy(s);
      return ok(s);
    } catch (e: any) {
      return reply.code(400).send(fail("STRATEGY_CREATE_FAILED", e?.message ?? "Invalid"));
    }
  });

  // patch general fields (enable/qty/fast/slow)
  app.patch("/strategies/:id", async (req: any, reply) => {
    const id = String(req.params.id);
    try {
      const patch = PatchStrategySchema.parse(req.body);
      const updated = updateStrategy(id, patch as any);
      if (!updated) return reply.code(404).send(fail("STRATEGY_NOT_FOUND", "No such strategy"));
      return ok(updated);
    } catch (e: any) {
      return reply.code(400).send(fail("STRATEGY_PATCH_FAILED", e?.message ?? "Invalid patch"));
    }
  });

  // ✅ patch execution mode only
  app.patch("/strategies/:id/mode", async (req: any, reply) => {
    const id = String(req.params.id);
    const mode = String(req.body?.executionMode);

    if (mode !== "PAPER" && mode !== "LIVE") {
      return reply
        .code(400)
        .send(fail("BAD_MODE", "executionMode must be PAPER or LIVE"));
    }

    const updated = updateStrategy(id, { executionMode: mode as any });
    if (!updated) return reply.code(404).send(fail("STRATEGY_NOT_FOUND", "No such strategy"));

    return ok(updated);
  });
}
