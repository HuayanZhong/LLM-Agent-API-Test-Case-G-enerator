import { HttpStatus } from "@nestjs/common"
import {
  isAuthApiError,
  isAuthRetryableFetchError,
  isAuthWeakPasswordError,
} from "@supabase/supabase-js"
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
  duplicateSignup: "该邮箱已注册，请直接登录",
  weakPassword: "密码不符合要求",
  invalidAddress: "邮箱地址无效",
  mailRestricted: "当前无法发送注册邮件",
  invalidCode: "验证码无效或已过期",
} as const

const RATE_LIMIT_CODES = new Set(["over_request_rate_limit", "over_email_send_rate_limit"])
const SESSION_CODES = new Set([
  "refresh_token_not_found",
  "refresh_token_already_used",
  "session_not_found",
  "session_expired",
])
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

/** 上游成功响应缺少必需字段时的公开错误，供服务层与兜底映射共用。 */
export function upstreamBadPayload(): PublicHttpError {
  return new PublicHttpError(
    HttpStatus.BAD_GATEWAY,
    "auth_bad_gateway",
    MESSAGES.upstreamUnexpected,
  )
}

/**
 * 把 Supabase Auth 错误与网络失败翻译成 HTTP 异常。
 * 未知错误一律 502，避免上游新增错误码时被误判成 400/401。
 */
export function toHttpException(error: unknown): PublicHttpError {
  // 已翻译过的公开错误原样返回，保证各 mapper 可重复调用。
  if (error instanceof PublicHttpError) return error
  // fetch 在 DNS / 连接失败时抛 TypeError；超时中止会抛 AbortError 或 TimeoutError。
  if (
    isAuthRetryableFetchError(error) ||
    error instanceof TypeError ||
    (error instanceof Error && (error.name === "AbortError" || error.name === "TimeoutError"))
  ) {
    return new PublicHttpError(
      HttpStatus.SERVICE_UNAVAILABLE,
      "auth_unavailable",
      MESSAGES.upstreamUnavailable,
    )
  }
  // SDK 把 GoTrue 的 weak_password 转成 AuthWeakPasswordError，isAuthApiError 不认它。
  if (isAuthWeakPasswordError(error)) {
    return new PublicHttpError(HttpStatus.BAD_REQUEST, "weak_password", MESSAGES.weakPassword)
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
  return upstreamBadPayload()
}

/** 已确认账号的重复注册；Supabase 在邮箱确认开启时用混淆用户隐藏该状态。 */
export function duplicateSignup(): PublicHttpError {
  return new PublicHttpError(
    HttpStatus.CONFLICT,
    "email_already_registered",
    MESSAGES.duplicateSignup,
  )
}

/** 将重发等注册公共错误转换为稳定的公开代码，保留可操作提示所需的信息。 */
export function toSignupSendException(error: unknown): PublicHttpError {
  if (isAuthApiError(error)) {
    switch (error.code) {
      case "weak_password":
        return new PublicHttpError(HttpStatus.BAD_REQUEST, error.code, MESSAGES.weakPassword)
      case "email_address_invalid":
        return new PublicHttpError(HttpStatus.BAD_REQUEST, error.code, MESSAGES.invalidAddress)
      case "email_address_not_authorized":
      case "signup_disabled":
        return new PublicHttpError(HttpStatus.FORBIDDEN, error.code, MESSAGES.mailRestricted)
    }
  }
  return toHttpException(error)
}

/** 发码专属：关闭邮箱确认时上游会直接报已存在，统一成同一个公开码。 */
export function toRegisterException(error: unknown): PublicHttpError {
  if (
    isAuthApiError(error) &&
    (error.code === "user_already_exists" || error.code === "email_exists")
  ) {
    return duplicateSignup()
  }
  return toSignupSendException(error)
}

/** 验证码被上游拒绝：统一 400，不区分过期、已用或账号不存在。 */
export function isOtpRejection(error: unknown): boolean {
  return isAuthApiError(error) && OTP_REJECTION_CODES.has(error.code ?? "")
}

/** 把验证码验证失败翻译为稳定公开错误，供服务层复用。 */
export function toOtpException(error: unknown): PublicHttpError {
  if (isOtpRejection(error)) {
    return new PublicHttpError(HttpStatus.BAD_REQUEST, "invalid_code", MESSAGES.invalidCode)
  }
  return toHttpException(error)
}
