import type { AuthSession, AuthUser } from "@workspace/types"
import { z } from "zod"

/** 前端可见的用户公开信息；与 `@workspace/types` 的 `AuthUser` 同形。 */
export const authUserSchema = z
  .object({
    id: z.string().meta({
      description: "用户 id（Supabase auth.users.id）",
      examples: ["9c25fd4f-f464-4864-8f04-f8d07e9bbfa7"],
    }),
    email: z.email().meta({ description: "用户邮箱", examples: ["user@example.com"] }),
  })
  .describe("前端可见的用户公开信息") satisfies z.ZodType<AuthUser>

/**
 * 用 `satisfies z.ZodType<AuthSession>` 锁住输出类型：共享类型改字段时这里会编译失败，
 * 文档不会悄悄与接口漂移。
 */
export const authSessionSchema = z
  .object({
    sessionId: z.string().meta({
      description: "BFF 会话 id，不透明随机串；不是 Supabase access token",
      examples: ["dA3pNR0aGEq5Kd_zmnn1KjRou25xj8YQO1SMLY56ydc"],
    }),
    user: authUserSchema.describe("当前登录用户"),
  })
  .describe("登录与会话查询的响应体") satisfies z.ZodType<AuthSession>
