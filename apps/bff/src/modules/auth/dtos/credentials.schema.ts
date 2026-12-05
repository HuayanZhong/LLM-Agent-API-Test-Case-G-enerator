import { z } from "zod"
import type { Credentials } from "../types/auth.types.ts"

/**
 * 邮箱 + 密码的基座：登录直接复用，注册 / 验证码再按需 `pick` / `extend`。
 * 单独成文件，避免派生 schema 各自复制一遍字段规则。
 */
export const credentialsSchema = z.object({
  email: z.email().meta({ description: "邮箱地址，作为登录账号", examples: ["user@example.com"] }),
  password: z
    .string()
    .min(6)
    .meta({ description: "密码，至少 6 位", examples: ["123456"] }),
}) satisfies z.ZodType<Credentials>
