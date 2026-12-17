import { describe, expect, it } from "vitest"
import { AuthApiError, AuthRetryableFetchError, AuthWeakPasswordError } from "@supabase/supabase-js"
import {
  duplicateSignup,
  isOtpRejection,
  toHttpException,
  toOtpException,
  toRegisterException,
  toSignupSendException,
} from "../mappers/auth-error.mapper.ts"

const UPSTREAM_SECRET = "https://secret-project.supabase.co"

describe("toHttpException", () => {
  it.each([
    [
      "凭据错误",
      new AuthApiError("Invalid login credentials", 400, "invalid_credentials"),
      401,
      "invalid_credentials",
      "邮箱或密码错误",
    ],
    [
      "邮箱未验证",
      new AuthApiError("Email not confirmed", 400, "email_not_confirmed"),
      403,
      "email_not_confirmed",
      "邮箱尚未验证",
    ],
    [
      "账号封禁",
      new AuthApiError("User banned", 403, "user_banned"),
      403,
      "account_unavailable",
      "账号不可用",
    ],
    [
      "请求限流码",
      new AuthApiError("Too many requests", 429, "over_request_rate_limit"),
      429,
      "rate_limited",
      "请求过于频繁",
    ],
    [
      "发信限流码",
      new AuthApiError("Too many emails", 429, "over_email_send_rate_limit"),
      429,
      "rate_limited",
      "请求过于频繁",
    ],
    [
      "仅状态码 429",
      new AuthApiError("Slow down", 429, undefined),
      429,
      "rate_limited",
      "请求过于频繁",
    ],
    [
      "refresh token 失效",
      new AuthApiError("Token not found", 400, "refresh_token_not_found"),
      401,
      "session_invalid",
      "会话已失效",
    ],
    [
      "会话已过期",
      new AuthApiError("Session expired", 403, "session_expired"),
      401,
      "session_invalid",
      "会话已失效",
    ],
  ])("%s 映射为 %i %s", (_name, error, status, code, message) => {
    const exception = toHttpException(error)

    expect(exception.getStatus()).toBe(status)
    expect(exception.body).toMatchObject({ statusCode: status, code, message })
  })

  it("网络失败映射为 503", () => {
    for (const error of [
      new AuthRetryableFetchError("Failed to fetch", 0),
      new TypeError("fetch failed"),
      Object.assign(new Error("aborted"), { name: "AbortError" }),
      new DOMException("timed out", "TimeoutError"),
    ]) {
      const exception = toHttpException(error)
      expect(exception.getStatus()).toBe(503)
      expect(exception.body).toMatchObject({ code: "auth_unavailable", message: "认证服务不可用" })
    }
  })

  it("SDK 弱密码错误类型映射为 400 weak_password", () => {
    const exception = toHttpException(new AuthWeakPasswordError("weak", 422, ["length"]))

    expect(exception.getStatus()).toBe(400)
    expect(exception.body).toMatchObject({ code: "weak_password", message: "密码不符合要求" })
  })

  it("未知错误回落 502", () => {
    const apiError = toHttpException(new AuthApiError("Something new", 400, "unexpected_code"))
    expect(apiError.getStatus()).toBe(502)
    expect(apiError.body).toMatchObject({ code: "auth_bad_gateway", message: "认证服务返回异常" })

    const unknown = toHttpException(new Error(`boom ${UPSTREAM_SECRET}`))
    expect(unknown.getStatus()).toBe(502)
    expect(unknown.body.code).toBe("auth_bad_gateway")
  })

  it("已翻译过的公开错误原样返回", () => {
    const error = duplicateSignup()
    expect(toHttpException(error)).toBe(error)
  })

  it("响应消息不回显上游原文", () => {
    const exception = toHttpException(
      new AuthApiError(
        `Invalid login credentials for ${UPSTREAM_SECRET}`,
        400,
        "invalid_credentials",
      ),
    )

    expect(exception.message).toBe("邮箱或密码错误")
    expect(exception.message).not.toContain(UPSTREAM_SECRET)
  })
})

describe("toSignupSendException", () => {
  it.each([
    [
      "SDK 弱密码错误类型",
      new AuthWeakPasswordError("weak", 422, ["length"]),
      400,
      "weak_password",
      "密码不符合要求",
    ],
    [
      "旧版弱密码 API 错误",
      new AuthApiError("weak", 422, "weak_password"),
      400,
      "weak_password",
      "密码不符合要求",
    ],
    [
      "邮箱地址无效",
      new AuthApiError("invalid address", 400, "email_address_invalid"),
      400,
      "email_address_invalid",
      "邮箱地址无效",
    ],
    [
      "发信受限",
      new AuthApiError("not authorized", 403, "email_address_not_authorized"),
      403,
      "email_address_not_authorized",
      "当前无法发送注册邮件",
    ],
    [
      "关闭注册",
      new AuthApiError("disabled", 403, "signup_disabled"),
      403,
      "signup_disabled",
      "当前无法发送注册邮件",
    ],
    [
      "限流",
      new AuthApiError("rate limited", 429, "over_email_send_rate_limit"),
      429,
      "rate_limited",
      "请求过于频繁",
    ],
    [
      "上游不可达",
      new AuthRetryableFetchError("Failed to fetch", 0),
      503,
      "auth_unavailable",
      "认证服务不可用",
    ],
  ])("%s 映射为 %i %s", (_name, error, status, code, message) => {
    const exception = toSignupSendException(error)

    expect(exception.getStatus()).toBe(status)
    expect(exception.body).toMatchObject({ statusCode: status, code, message })
  })

  it("未识别的 API 错误回落 502", () => {
    const exception = toSignupSendException(new AuthApiError("new", 400, "unexpected"))

    expect(exception.getStatus()).toBe(502)
    expect(exception.body.code).toBe("auth_bad_gateway")
  })
})

describe("toRegisterException", () => {
  it.each([
    [
      "账号已存在",
      new AuthApiError("User already registered", 422, "user_already_exists"),
      409,
      "email_already_registered",
    ],
    [
      "邮箱已存在",
      new AuthApiError("Email exists", 422, "email_exists"),
      409,
      "email_already_registered",
    ],
  ])("%s 映射为 %i 与 %s", (_name, error, status, code) => {
    const exception = toRegisterException(error)

    expect(exception.getStatus()).toBe(status)
    expect(exception.body.code).toBe(code)
  })

  it("其他注册错误沿用发码映射", () => {
    const exception = toRegisterException(new AuthApiError("weak", 422, "weak_password"))

    expect(exception.getStatus()).toBe(400)
    expect(exception.body.code).toBe("weak_password")
  })

  it("已识别的公开错误原样返回", () => {
    const error = duplicateSignup()

    expect(toRegisterException(error)).toBe(error)
  })

  it("响应消息不回显上游原文", () => {
    const exception = toRegisterException(
      new AuthApiError(`User already registered at ${UPSTREAM_SECRET}`, 422, "user_already_exists"),
    )

    expect(JSON.stringify(exception.body)).not.toContain(UPSTREAM_SECRET)
  })
})

describe("验证码错误映射", () => {
  it.each(["otp_expired", "access_denied", "user_not_found", "invalid_credentials"])(
    "isOtpRejection 识别 %s",
    (code) => {
      expect(isOtpRejection(new AuthApiError("rejected", 403, code))).toBe(true)
    },
  )

  it("isOtpRejection 不误判其他错误", () => {
    expect(isOtpRejection(new AuthApiError("other", 400, "unexpected_code"))).toBe(false)
    expect(isOtpRejection(new Error("boom"))).toBe(false)
  })

  it("toOtpException 把 OTP 拒绝映射为 400 invalid_code", () => {
    const exception = toOtpException(new AuthApiError("expired", 403, "otp_expired"))

    expect(exception.getStatus()).toBe(400)
    expect(exception.body).toMatchObject({ code: "invalid_code", message: "验证码无效或已过期" })
  })

  it("toOtpException 对其他错误沿用通用映射", () => {
    const exception = toOtpException(new TypeError("fetch failed"))

    expect(exception.getStatus()).toBe(503)
    expect(exception.body.code).toBe("auth_unavailable")
  })
})
