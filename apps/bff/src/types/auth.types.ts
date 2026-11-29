import type { AuthUser } from "@workspace/types"

/**
 * BFF 内部的 Supabase 会话：token 字段只存在于服务端进程，不进 `@workspace/types`。
 * 前端可见的公开形状是那里的 `AuthUser` / `AuthSession`。
 */
export interface AuthTokens {
  user: AuthUser
  accessToken: string
  refreshToken: string
  /** access token 到期时间（毫秒时间戳）。 */
  expiresAt: number
}

export interface StoredSession extends AuthTokens {
  createdAt: number
  lastSeenAt: number
}

export type CreateSessionInput = Omit<StoredSession, "createdAt" | "lastSeenAt">
