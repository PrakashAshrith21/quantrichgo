import { z } from "zod";
import { Strategy, ExecutionMode } from "./types";

const StrategySchema = z.object({
  name: z.string().min(3),
  type: z.literal("EMA_CROSS"),
  side: z.literal("LONG_ONLY"),

  instrumentToken: z.string().min(3),
  qty: z.number().int().positive(),

  fast: z.number().int().min(2).max(200),
  slow: z.number().int().min(3).max(300),

  enabled: z.boolean().optional(),

  // ✅ NEW (optional input)
  executionMode: z.enum(["PAPER", "LIVE"]).optional(),
});

export function validateStrategy(
  input: any
): Omit<Strategy, "id" | "createdAt" | "updatedAt"> {
  const parsed = StrategySchema.parse(input);

  if (parsed.fast >= parsed.slow) {
    throw new Error("FAST_MUST_BE_LESS_THAN_SLOW");
  }

  const executionMode: ExecutionMode = parsed.executionMode ?? "PAPER";

  return {
    ...parsed,
    enabled: parsed.enabled ?? true,
    executionMode,
  };
}
