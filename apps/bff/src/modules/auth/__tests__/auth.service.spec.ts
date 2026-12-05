import type { SupabaseClient } from "@supabase/supabase-js"
import { afterEach, describe, expect, it, vi, type Mock } from "vitest"
import type { BffEnv } from "../../../config/config.ts"
import { AuthService } from "../services/auth.service.ts"

const CONFIG: BffEnv = {
  BFF_PORT: 4000,
  SUPABASE_URL: "https://example.supabase.co",
  SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
  BFF_INTERNAL_TOKEN: "t".repeat(32),
  BACKEND_URL: "http://127.0.0.1:5000",
}

const SESSION = {
  access_token: "access",
  refresh_token: "refresh",
  expires_at: 1_700_000_000,
  expires_in: 3600,
}

type AuthStubFn = (input: unknown) => Promise<unknown>

type AuthStub = {
  signInWithPassword: Mock<AuthStubFn>
  refreshSession: Mock<AuthStubFn>
  signUp?: Mock<AuthStubFn>
  resend?: Mock<AuthStubFn>
  verifyOtp?: Mock<AuthStubFn>
}

function createService(overrides: Partial<AuthStub> = {}) {
  const auth: AuthStub = {
    signInWithPassword: vi.fn<AuthStubFn>(),
    refreshSession: vi.fn<AuthStubFn>(),
    ...overrides,
  }
  return new AuthService(() => ({ auth }) as unknown as SupabaseClient, CONFIG)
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

  it("登录失败时原样抛出 Supabase 错误", async () => {
    const error = new Error("invalid credentials")
    const signInWithPassword = vi.fn<AuthStubFn>().mockResolvedValue({
      data: { user: null, session: null },
      error,
    })
    const service = createService({ signInWithPassword })

    await expect(service.signIn("user@example.com", "wrong")).rejects.toBe(error)
  })

  it("登录响应缺少会话时抛错", async () => {
    const signInWithPassword = vi.fn<AuthStubFn>().mockResolvedValue({
      data: { user: null, session: null },
      error: null,
    })
    const service = createService({ signInWithPassword })

    await expect(service.signIn("user@example.com", "secret")).rejects.toThrow(
      "Supabase did not return a session",
    )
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

  it("刷新失败时抛出 Supabase 错误", async () => {
    const error = new Error("refresh revoked")
    const refreshSession = vi.fn<AuthStubFn>().mockResolvedValue({
      data: { user: null, session: null },
      error,
    })
    const service = createService({ refreshSession })

    await expect(service.refresh("old")).rejects.toBe(error)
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
  await expect(service.register(email, "Secret-123")).rejects.toBe(error)
  await expect(service.resendSignupCode(email)).rejects.toBe(error)
  await expect(service.verifySignupCode(email, "00012345")).rejects.toBe(error)
})

it("signUp 返回空 identities 时识别为已确认账号的重复注册", async () => {
  const signUp = vi.fn<AuthStubFn>().mockResolvedValue({
    data: { user: { identities: [] }, session: null },
    error: null,
  })
  const service = createService({ signUp })

  await expect(service.register("dup@example.com", "Secret-123")).resolves.toBe(true)
})

it("缺少 identities 时不误判为重复注册", async () => {
  const signUp = vi.fn<AuthStubFn>().mockResolvedValue({
    data: { user: { id: "new" }, session: null },
    error: null,
  })
  const service = createService({ signUp })

  await expect(service.register("new@example.com", "Secret-123")).resolves.toBe(false)
})
