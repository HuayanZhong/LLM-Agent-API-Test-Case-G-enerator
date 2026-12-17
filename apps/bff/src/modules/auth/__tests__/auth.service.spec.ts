import { AuthApiError, AuthWeakPasswordError, type SupabaseClient } from "@supabase/supabase-js"
import { afterEach, describe, expect, it, vi } from "vitest"
import { TEST_CONFIG } from "../../../config/__tests__/test-config.ts"
import { PublicHttpError } from "../../../common/exceptions/public-http-error.exception.ts"
import { AuthService } from "../services/auth.service.ts"
import {
  createSupabaseAuthStub,
  type AuthStubFn,
  type SupabaseAuthStub,
} from "./supabase-auth-stub.ts"

const NOW = 1_700_000_000_000

const SESSION = {
  access_token: "access",
  refresh_token: "refresh",
  expires_at: 1_700_000_000,
  expires_in: 3600,
}

function createService(overrides: Partial<SupabaseAuthStub> = {}, now = () => NOW) {
  const auth = { ...createSupabaseAuthStub(), ...overrides }
  return new AuthService(() => ({ auth }) as unknown as SupabaseClient, TEST_CONFIG, now)
}

describe("AuthService", () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it("登录成功时把 Supabase 会话转换为 AuthTokens", async () => {
    const signInWithPassword = vi.fn<AuthStubFn>().mockResolvedValue({
      data: { user: { id: "u1", email: "user@example.com" }, session: SESSION },
      error: null,
    })
    const service = createService({ signInWithPassword })

    await expect(service.signIn("user@example.com", "secret")).resolves.toEqual({
      user: { id: "u1", email: "user@example.com" },
      accessToken: "access",
      refreshToken: "refresh",
      expiresAt: 1_700_000_000_000,
    })
    expect(signInWithPassword).toHaveBeenCalledWith({
      email: "user@example.com",
      password: "secret",
    })
  })

  it("用户邮箱缺失时回退到登录邮箱", async () => {
    const signInWithPassword = vi.fn<AuthStubFn>().mockResolvedValue({
      data: { user: { id: "u1", email: null }, session: SESSION },
      error: null,
    })
    const service = createService({ signInWithPassword })

    await expect(service.signIn("fallback@example.com", "secret")).resolves.toMatchObject({
      user: { email: "fallback@example.com" },
    })
  })

  it("登录失败时抛出映射后的公开错误", async () => {
    const error = new Error("invalid credentials")
    const signInWithPassword = vi.fn<AuthStubFn>().mockResolvedValue({
      data: { user: null, session: null },
      error,
    })
    const service = createService({ signInWithPassword })

    await expect(service.signIn("user@example.com", "wrong")).rejects.toMatchObject({
      status: 502,
      body: { code: "auth_bad_gateway" },
    })
  })

  it("登录返回可重试网络错误时映射为 503 auth_unavailable", async () => {
    const error = new TypeError("fetch failed")
    const signInWithPassword = vi.fn<AuthStubFn>().mockResolvedValue({
      data: { user: null, session: null },
      error,
    })
    const service = createService({ signInWithPassword })

    await expect(service.signIn("user@example.com", "secret")).rejects.toBeInstanceOf(
      PublicHttpError,
    )
    await expect(service.signIn("user@example.com", "secret")).rejects.toMatchObject({
      status: 503,
      body: { code: "auth_unavailable" },
    })
  })

  it("登录响应缺少会话时按未映射上游错误返回 502", async () => {
    const signInWithPassword = vi.fn<AuthStubFn>().mockResolvedValue({
      data: { user: null, session: null },
      error: null,
    })
    const service = createService({ signInWithPassword })

    await expect(service.signIn("user@example.com", "secret")).rejects.toMatchObject({
      status: 502,
      body: { code: "auth_bad_gateway" },
    })
  })

  it("SDK 方法直接抛出的普通异常也映射为 502，不落成 500", async () => {
    const signInWithPassword = vi
      .fn<AuthStubFn>()
      .mockRejectedValue(new Error("Supabase did not return a session"))
    const verifyOtp = vi
      .fn<AuthStubFn>()
      .mockRejectedValue(new Error("An error occurred on token verification."))
    const refreshSession = vi.fn<AuthStubFn>().mockRejectedValue(new Error("socket hangup"))
    const service = createService({ signInWithPassword, verifyOtp, refreshSession })

    await expect(service.signIn("user@example.com", "secret")).rejects.toMatchObject({
      status: 502,
      body: { code: "auth_bad_gateway" },
    })
    await expect(service.verifySignupCode("new@example.com", "00012345")).rejects.toMatchObject({
      status: 502,
      body: { code: "auth_bad_gateway" },
    })
    await expect(service.refresh("refresh")).rejects.toMatchObject({
      status: 502,
      body: { code: "auth_bad_gateway" },
    })
  })

  it("刷新成功时返回新的 token 组", async () => {
    const refreshSession = vi.fn<AuthStubFn>().mockResolvedValue({
      data: { user: { id: "u1", email: "user@example.com" }, session: SESSION },
      error: null,
    })
    const service = createService({ refreshSession })

    await expect(service.refresh("refresh")).resolves.toMatchObject({
      accessToken: "access",
      refreshToken: "refresh",
    })
    expect(refreshSession).toHaveBeenCalledWith({ refresh_token: "refresh" })
  })

  it("刷新失败时抛出映射后的公开错误", async () => {
    const error = new Error("refresh revoked")
    const refreshSession = vi.fn<AuthStubFn>().mockResolvedValue({
      data: { user: null, session: null },
      error,
    })
    const service = createService({ refreshSession })

    await expect(service.refresh("old")).rejects.toMatchObject({
      body: { code: "auth_bad_gateway" },
    })
  })

  it("登出调用 Auth REST 并带上 access token", async () => {
    const fetchMock = vi.fn<AuthStubFn>().mockResolvedValue({ ok: true, status: 204 })
    vi.stubGlobal("fetch", fetchMock)
    const service = createService()

    await service.signOut("access")

    expect(fetchMock).toHaveBeenCalledWith(
      "https://example.supabase.co/auth/v1/logout?scope=local",
      {
        method: "POST",
        headers: {
          apikey: "sb_publishable_test",
          Authorization: "Bearer access",
        },
        signal: expect.any(AbortSignal),
      },
    )
  })

  it("登出失败时抛错，由调用方决定是否仍清理本地会话", async () => {
    vi.stubGlobal("fetch", vi.fn<AuthStubFn>().mockResolvedValue({ ok: false, status: 500 }))
    const service = createService()

    await expect(service.signOut("access")).rejects.toThrow(
      "Supabase logout failed with status 500",
    )
  })
})

it("使用 Supabase 的注册、重发和验证码校验契约", async () => {
  const signUp = vi.fn<AuthStubFn>().mockResolvedValue({
    data: { user: { identities: [{}] }, session: null },
    error: null,
  })
  const resend = vi.fn<AuthStubFn>().mockResolvedValue({ error: null })
  const verifyOtp = vi.fn<AuthStubFn>().mockResolvedValue({
    data: { user: { id: "new", email: "new@example.com" }, session: SESSION },
    error: null,
  })
  const service = createService({ signUp, resend, verifyOtp })
  const email = "new@example.com"

  await service.register(email, "Secret-123")
  await service.resendSignupCode(email)
  await expect(service.verifySignupCode(email, "00012345")).resolves.toMatchObject({
    user: { id: "new", email },
    accessToken: SESSION.access_token,
  })
  expect(signUp).toHaveBeenCalledWith({ email, password: "Secret-123" })
  expect(resend).toHaveBeenCalledWith({ type: "signup", email })
  expect(verifyOtp).toHaveBeenCalledWith({ type: "signup", email, token: "00012345" })

  const error = new Error("upstream")
  signUp.mockResolvedValue({ error })
  resend.mockResolvedValue({ error })
  verifyOtp.mockResolvedValue({ error })
  await expect(service.register(email, "Secret-123")).rejects.toMatchObject({
    body: { code: "auth_bad_gateway" },
  })
  await expect(service.resendSignupCode(email)).rejects.toMatchObject({
    body: { code: "auth_bad_gateway" },
  })
  await expect(service.verifySignupCode(email, "00012345")).rejects.toMatchObject({
    body: { code: "auth_bad_gateway" },
  })
})

it("signUp 返回空 identities 时抛重复注册公开错误", async () => {
  const signUp = vi.fn<AuthStubFn>().mockResolvedValue({
    data: { user: { identities: [] }, session: null },
    error: null,
  })
  const service = createService({ signUp })

  await expect(service.register("dup@example.com", "Secret-123")).rejects.toMatchObject({
    status: 409,
    body: { code: "email_already_registered" },
  })
})

it("缺少 identities 时正常完成注册", async () => {
  const signUp = vi.fn<AuthStubFn>().mockResolvedValue({
    data: { user: { id: "new" }, session: null },
    error: null,
  })
  const service = createService({ signUp })

  await expect(service.register("new@example.com", "Secret-123")).resolves.toBeUndefined()
})

it("注册返回弱密码错误类型时映射为 400 weak_password", async () => {
  const weak = new AuthWeakPasswordError("weak", 422, ["length"])
  const signUp = vi.fn<AuthStubFn>().mockResolvedValue({
    data: { user: null, session: null },
    error: weak,
  })
  const service = createService({ signUp })

  await expect(service.register("new@example.com", "123")).rejects.toMatchObject({
    status: 400,
    body: { code: "weak_password" },
  })
})

it("验证码被拒绝时映射为 400 invalid_code", async () => {
  const verifyOtp = vi.fn<AuthStubFn>().mockResolvedValue({
    data: { user: null, session: null },
    error: new AuthApiError("expired", 403, "otp_expired"),
  })
  const service = createService({ verifyOtp })

  await expect(service.verifySignupCode("new@example.com", "00012345")).rejects.toMatchObject({
    status: 400,
    body: { code: "invalid_code" },
  })
})
