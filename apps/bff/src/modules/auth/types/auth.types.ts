import type { AuthUser } from "@workspace/types"

/** 登录与注册共用的凭据形状；入参 schema 用 `satisfies z.ZodType<T>` 锁定。 */
export interface Credentials {
  email: string
  password: string
}

export type LoginBody = Credentials

export interface SignupEmailBody {
  email: string
}

export interface VerifySignupCodeBody {
  email: string
  code: string
}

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

/**
 * guard 解析后的请求上下文：会话 id 与 token 组一起挂到 request，
 * controller 用 id 回填响应，用 token 组判断是否需要续期。
 */
export interface RequestSession {
  sessionId: string
  session: StoredSession
}
