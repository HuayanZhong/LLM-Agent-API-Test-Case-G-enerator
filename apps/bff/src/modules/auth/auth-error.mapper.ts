import {
  BadGatewayException,
  BadRequestException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  ServiceUnavailableException,
  UnauthorizedException,
} from "@nestjs/common"
import { isAuthApiError, isAuthRetryableFetchError } from "@supabase/supabase-js"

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

function tooManyRequests(): HttpException {
  return new HttpException(MESSAGES.rateLimited, HttpStatus.TOO_MANY_REQUESTS)
}

/**
 * 把 Supabase Auth 错误与网络失败翻译成 HTTP 异常。
 * 未知错误一律 502，避免上游新增错误码时被误判成 400/401。
 */
export function toHttpException(error: unknown): HttpException {
  if (isAuthRetryableFetchError(error)) {
    return new ServiceUnavailableException(MESSAGES.upstreamUnavailable)
  }
  // fetch 在 DNS / 连接失败时抛 TypeError；超时中止会抛 AbortError。
  if (error instanceof TypeError || (error instanceof Error && error.name === "AbortError")) {
    return new ServiceUnavailableException(MESSAGES.upstreamUnavailable)
  }
  if (isAuthApiError(error)) {
    if (error.code === "invalid_credentials") {
      return new UnauthorizedException(MESSAGES.credentials)
    }
    if (error.code === "email_not_confirmed") {
      return new ForbiddenException(MESSAGES.emailNotConfirmed)
    }
    if (error.code === "user_banned") {
      return new ForbiddenException(MESSAGES.accountUnavailable)
    }
    if (error.status === HttpStatus.TOO_MANY_REQUESTS || RATE_LIMIT_CODES.has(error.code ?? "")) {
      return tooManyRequests()
    }
    if (SESSION_CODES.has(error.code ?? "")) {
      return new UnauthorizedException(MESSAGES.sessionExpired)
    }
    return new BadGatewayException(MESSAGES.upstreamUnexpected)
  }
  return new BadGatewayException(MESSAGES.upstreamUnexpected)
}

/** 将注册上游错误转换为稳定的公开代码，保留可操作提示所需的信息。 */
export function toSignupSendException(error: unknown): HttpException {
  if (isAuthApiError(error)) {
    switch (error.code) {
      case "weak_password":
        return new BadRequestException({
          statusCode: HttpStatus.BAD_REQUEST,
          code: error.code,
          message: "密码不符合要求",
        })
      case "email_address_invalid":
        return new BadRequestException({
          statusCode: HttpStatus.BAD_REQUEST,
          code: error.code,
          message: "邮箱地址无效",
        })
      case "email_address_not_authorized":
      case "signup_disabled":
        return new ForbiddenException({
          statusCode: HttpStatus.FORBIDDEN,
          code: error.code,
          message: "当前无法发送注册邮件",
        })
    }
  }
  return toHttpException(error)
}
