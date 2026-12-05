import type { HealthResponse } from "@workspace/types"
import { z } from "zod"

/** 与 `HealthResponse` 同形；共享类型改动时这里编译失败。 */
export const healthResponseSchema = z
  .object({
    status: z.literal("ok").meta({ description: "服务状态，正常时固定为 ok" }),
    service: z.string().meta({ description: "服务名", examples: ["bff"] }),
  })
  .describe("健康检查响应体") satisfies z.ZodType<HealthResponse>
