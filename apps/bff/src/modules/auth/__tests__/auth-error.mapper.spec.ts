import { describe, expect, it } from "vitest"
import { AuthApiError, AuthRetryableFetchError } from "@supabase/supabase-js"
import {
  duplicateSignup,
  toHttpException,
  toRegisterException,
} from "../mappers/auth-error.mapper.ts"

const UPSTREAM_SECRET = "https://secret-project.supabase.co"

describe("toHttpException", () => {
  it.each([
    ["凭据错误", new AuthApiError("Invalid login credentials", 400, "invalid_credentials"), 401],
    ["邮箱未验证", new AuthApiError("Email not confirmed", 400, "email_not_confirmed"), 403],
    ["账号封禁", new AuthApiError("User banned", 403, "user_banned"), 403],
    ["请求限流码", new AuthApiError("Too many requests", 429, "over_request_rate_limit"), 429],
    ["发信限流码", new AuthApiError("Too many emails", 429, "over_email_send_rate_limit"), 429],
    ["仅状态码 429", new AuthApiError("Slow down", 429, undefined), 429],
    [
      "refresh token 失效",
      new AuthApiError("Token not found", 400, "refresh_token_not_found"),
      401,
    ],
    ["会话已过期", new AuthApiError("Session expired", 403, "session_expired"), 401],
  ])("%s 映射为 %i", (_name, error, status) => {
    expect(toHttpException(error).getStatus()).toBe(status)
  })

  it("网络失败映射为 503", () => {
    expect(toHttpException(new AuthRetryableFetchError("Failed to fetch", 0)).getStatus()).toBe(503)
    expect(toHttpException(new TypeError("fetch failed")).getStatus()).toBe(503)
  })

  it("未知错误回落 502", () => {
    expect(
      toHttpException(new AuthApiError("Something new", 400, "unexpected_code")).getStatus(),
    ).toBe(502)
    expect(toHttpException(new Error(`boom ${UPSTREAM_SECRET}`)).getStatus()).toBe(502)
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
