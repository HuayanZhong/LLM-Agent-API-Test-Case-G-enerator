import { z } from "zod"

/**
 * Nest 默认错误体：`statusCode` / `message` / `error`。
 * 400 的 `message` 是字段消息数组（StandardSchemaValidationPipe），
 * 其余认证错误是一条中文短句。
 */
export const errorResponseSchema = z.object({
  statusCode: z.number(),
  message: z.union([z.string(), z.array(z.string())]),
  error: z.string().optional(),
})
