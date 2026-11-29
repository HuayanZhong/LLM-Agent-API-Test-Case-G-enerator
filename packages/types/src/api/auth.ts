/** 前端可见的用户公开信息；不包含任何 Supabase token。 */
export interface AuthUser {
  id: string
  email: string
}

/** BFF 返回给前端的会话摘要；`sessionId` 是不透明会话凭证，不是 access token。 */
export interface AuthSession {
  sessionId: string
  user: AuthUser
}
