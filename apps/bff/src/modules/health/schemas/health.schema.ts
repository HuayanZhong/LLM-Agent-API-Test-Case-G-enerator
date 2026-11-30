import type { HealthResponse } from "@workspace/types"
import { z } from "zod"

/** 与 `HealthResponse` 同形；共享类型改动时这里编译失败。 */
export const healthResponseSchema: z.ZodType<HealthResponse> = z.object({
  status: z.literal("ok"),
  service: z.string(),
})
