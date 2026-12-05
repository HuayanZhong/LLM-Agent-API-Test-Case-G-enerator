const SESSION_KEY = "interface-test-agent:session-id"

/** 在客户端读取当前窗口的会话 ID，供刷新后向 BFF 确认身份。 */
export function readSessionId() {
  return window.sessionStorage.getItem(SESSION_KEY)
}

/** 保存 BFF 返回的不透明 ID。密码和 Supabase token 不进入此存储。 */
export function saveSessionId(sessionId: string) {
  window.sessionStorage.setItem(SESSION_KEY, sessionId)
}

/** 在 BFF 确认会话失效或退出成功后，移除当前窗口的凭证。 */
export function clearSessionId() {
  window.sessionStorage.removeItem(SESSION_KEY)
}
