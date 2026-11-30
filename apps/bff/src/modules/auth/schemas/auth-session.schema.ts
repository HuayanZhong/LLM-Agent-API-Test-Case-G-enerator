import type { AuthSession } from "@workspace/types"
import { z } from "zod"

/** 前端可见的用户公开信息；与 `@workspace/types` 的 `AuthUser` 同形。 */
const authUserSchema = z.object({
  id: z.string(),
  email: z.email(),
})

/**
 * 用 `z.ZodType<AuthSession>` 锁住输出类型：共享类型改字段时这里会编译失败，
 * 文档不会悄悄与接口漂移。
 */
export const authSessionSchema: z.ZodType<AuthSession> = z.object({
  sessionId: z.string(),
  user: authUserSchema,
})
