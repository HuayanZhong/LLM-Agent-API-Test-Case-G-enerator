import { HttpStatus } from "@nestjs/common"
import { isAuthApiError, isAuthRetryableFetchError } from "@supabase/supabase-js"
import { PublicHttpError } from "../../../common/exceptions/public-http-error.exception.ts"

/**
 * 对上游错误只做状态码翻译，不回显 message / URL / key：
 * 上游文本可能包含项目地址或内部提示，直接透出等于把部署细节交给渲染进程。
 */
const MESSAGES = {
  credentials: "邮箱或密码错误",
  emailNotConfirmed: "邮箱尚未验证",
  accountUnavailable: "账号不可用",
  sessionExpired: "会话已失效",
  rateLimited: "请求过于频繁",
  upstreamUnavailable: "认证服务不可用",
  upstreamUnexpected: "认证服务返回异常",
} as const

const RATE_LIMIT_CODES = new Set(["over_request_rate_limit", "over_email_send_rate_limit"])
const SESSION_CODES = new Set([
  "refresh_token_not_found",
  "refresh_token_already_used",
  "session_not_found",
  "session_expired",
])
const SIGNUP_ENUMERATION_CODES = new Set(["user_already_exists", "email_exists"])
const RESEND_ENUMERATION_CODES = new Set(["user_not_found", "email_already_confirmed"])
const OTP_REJECTION_CODES = new Set([
  "otp_expired",
  "access_denied",
  "user_not_found",
  "invalid_credentials",
])

/** 会话 ID 缺失、无效或无法续期走同一错误，避免暴露会话是否曾经存在。 */
export function invalidSession(): PublicHttpError {
  return new PublicHttpError(HttpStatus.UNAUTHORIZED, "session_invalid", MESSAGES.sessionExpired)
}

/**
 * 把 Supabase Auth 错误与网络失败翻译成 HTTP 异常。
 * 未知错误一律 502，避免上游新增错误码时被误判成 400/401。
 */
export function toHttpException(error: unknown): PublicHttpError {
  // fetch 在 DNS / 连接失败时抛 TypeError；超时中止会抛 AbortError。
  if (
    isAuthRetryableFetchError(error) ||
    error instanceof TypeError ||
    (error instanceof Error && error.name === "AbortError")
  ) {
    return new PublicHttpError(
      HttpStatus.SERVICE_UNAVAILABLE,
      "auth_unavailable",
      MESSAGES.upstreamUnavailable,
    )
  }
  if (isAuthApiError(error)) {
    // Supabase 的错误码是可选的；统一成字符串后只做一次空值处理。
    const code = error.code ?? ""
    if (code === "invalid_credentials") {
      return new PublicHttpError(
        HttpStatus.UNAUTHORIZED,
        "invalid_credentials",
        MESSAGES.credentials,
      )
    }
    if (code === "email_not_confirmed") {
      return new PublicHttpError(
        HttpStatus.FORBIDDEN,
        "email_not_confirmed",
        MESSAGES.emailNotConfirmed,
      )
    }
    if (code === "user_banned") {
      return new PublicHttpError(
        HttpStatus.FORBIDDEN,
        "account_unavailable",
        MESSAGES.accountUnavailable,
      )
    }
    if (error.status === HttpStatus.TOO_MANY_REQUESTS || RATE_LIMIT_CODES.has(code)) {
      return new PublicHttpError(HttpStatus.TOO_MANY_REQUESTS, "rate_limited", MESSAGES.rateLimited)
    }
    if (SESSION_CODES.has(code)) {
      return invalidSession()
    }
  }
  return new PublicHttpError(
    HttpStatus.BAD_GATEWAY,
    "auth_bad_gateway",
    MESSAGES.upstreamUnexpected,
  )
}

/** 将注册上游错误转换为稳定的公开代码，保留可操作提示所需的信息。 */
export function toSignupSendException(error: unknown): PublicHttpError {
  if (isAuthApiError(error)) {
    switch (error.code) {
      case "weak_password":
        return new PublicHttpError(HttpStatus.BAD_REQUEST, error.code, "密码不符合要求")
      case "email_address_invalid":
        return new PublicHttpError(HttpStatus.BAD_REQUEST, error.code, "邮箱地址无效")
      case "email_address_not_authorized":
      case "signup_disabled":
        return new PublicHttpError(HttpStatus.FORBIDDEN, error.code, "当前无法发送注册邮件")
    }
  }
  return toHttpException(error)
}

/** 发码时上游已存在账号：按统一受理返回，避免通过响应探测账号。 */
export function isEnumerationSafeSignupError(error: unknown): boolean {
  return isAuthApiError(error) && SIGNUP_ENUMERATION_CODES.has(error.code ?? "")
}

/** 重发时账号不存在或已确认：同样按统一受理返回。 */
export function isEnumerationSafeResendError(error: unknown): boolean {
  return isAuthApiError(error) && RESEND_ENUMERATION_CODES.has(error.code ?? "")
}

/** 验证码被上游拒绝：统一 400，不区分过期、已用或账号不存在。 */
export function isOtpRejection(error: unknown): boolean {
  return isAuthApiError(error) && OTP_REJECTION_CODES.has(error.code ?? "")
}
