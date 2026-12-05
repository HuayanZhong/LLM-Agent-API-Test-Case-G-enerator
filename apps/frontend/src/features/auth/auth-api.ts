import { createBrowserRequestClient, HTTPError } from "@workspace/request"
import type { AuthSession, HttpErrorBody } from "@workspace/types"

function client() {
  // Next 在静态构建时内联公开地址。认证请求失败后由用户决定是否重试。
  return createBrowserRequestClient({
    baseURL: process.env.NEXT_PUBLIC_BFF_URL ?? "http://127.0.0.1:4000",
    retry: 0,
    cache: "no-store",
  })
}

/** 用邮箱和密码向 BFF 建立会话，返回公开会话摘要。请求失败时抛出客户端错误。 */
export function login(email: string, password: string, signal: AbortSignal) {
  return client().post("auth/login", { json: { email, password }, signal }).json<AuthSession>()
}

/** 用不透明 ID 向 BFF 确认会话。401 表示当前 ID 已不可用。 */
export function getSession(sessionId: string, signal: AbortSignal) {
  return client()
    .get("auth/session", { headers: { "x-session-id": sessionId }, signal })
    .json<AuthSession>()
}

/** 通知 BFF 撤销会话。204 无响应体，失败时由调用方决定是否重试。 */
export async function logout(sessionId: string) {
  await client().post("auth/logout", { headers: { "x-session-id": sessionId } })
}

/** 提取认证响应状态码。网络错误和超时没有 HTTP 状态。 */
export function authStatus(error: unknown) {
  return error instanceof HTTPError ? error.response.status : undefined
}

/** 使用邮箱和密码发起注册，Supabase 负责发送验证码。 */
export async function requestSignupCode(email: string, password: string, signal: AbortSignal) {
  await client().post("auth/register", { json: { email, password }, signal })
}

/** 为待确认的邮箱重发验证码，频率由服务端限制。 */
export async function resendSignupCode(email: string, signal: AbortSignal) {
  await client().post("auth/register/resend", { json: { email }, signal })
}

/** 验证注册验证码，返回新建的 BFF 会话。 */
export function verifySignupCode(email: string, code: string, signal: AbortSignal) {
  return client()
    .post("auth/register/verify", { json: { email, code }, signal })
    .json<AuthSession>()
}

function authErrorBody(
  error: unknown,
): Partial<Pick<HttpErrorBody, "code" | "fields">> | undefined {
  if (!(error instanceof HTTPError)) return
  const data: unknown = error.data
  if (data && typeof data === "object" && !Array.isArray(data)) {
    return data as Partial<Pick<HttpErrorBody, "code" | "fields">>
  }
}

/** 读取公开错误码。界面按错误码或状态选择本地化文案。 */
export function signupErrorCode(error: unknown): string | undefined {
  const code = authErrorBody(error)?.code
  return typeof code === "string" ? code : undefined
}

/** 只识别当前契约的字段错误，旧版 BFF 的消息和未知字段代码交给表单回退。 */
export function authInvalidFields(error: unknown): string[] {
  const data = authErrorBody(error)
  if (data?.code !== "validation_failed" || !Array.isArray(data.fields)) return []
  return (data.fields as unknown[]).flatMap((issue) => {
    if (!issue || typeof issue !== "object") return []
    const { path, code } = issue as { path?: unknown; code?: unknown }
    return typeof path === "string" && code === "invalid_value" ? [path] : []
  })
}
