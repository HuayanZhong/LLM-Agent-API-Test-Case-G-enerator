import { z } from "zod"

/**
 * Nest 默认错误体：`statusCode` / `message` / `error`。
 * 400 的 `message` 是字段消息数组（StandardSchemaValidationPipe），
 * 其余认证错误是一条中文短句。
 */
export const errorResponseSchema = z
  .object({
    statusCode: z.number().meta({ description: "HTTP 状态码", examples: [401] }),
    message: z.union([z.string(), z.array(z.string())]).meta({
      description: "错误信息；400 为字段消息数组，其余为单条中文短句",
      examples: ["邮箱或密码错误"],
    }),
    error: z
      .string()
      .optional()
      .meta({ description: "Nest 的错误类别，例如 Unauthorized", examples: ["Unauthorized"] }),
  })
  .describe("Nest 默认错误响应体")

/** 注册错误沿用 Nest envelope，已知输入或发信错误增加稳定的提示码。 */
export const signupErrorResponseSchema = errorResponseSchema.extend({
  code: z
    .enum([
      "weak_password",
      "email_address_invalid",
      "email_address_not_authorized",
      "signup_disabled",
    ])
    .optional(),
})
