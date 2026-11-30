import { z } from "zod"

/**
 * 邮箱 + 密码的基座：登录直接复用，注册 / 验证码再按需 `pick` / `extend`。
 * 单独成文件，避免派生 schema 各自复制一遍字段规则。
 */
export const credentialsSchema = z.object({
  email: z.email(),
  password: z.string().min(6),
})
