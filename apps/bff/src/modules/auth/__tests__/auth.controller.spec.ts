import { Test } from "@nestjs/testing"
import { describe, expect, it, vi } from "vitest"
import { AuthApiError } from "@supabase/supabase-js"
import type { HttpException } from "@nestjs/common"
import { AuthController } from "../auth.controller.ts"
import { AuthService } from "../auth.service.ts"
import { SessionStore } from "../infrastructure/session-store.ts"
import type { AuthTokens, CreateSessionInput } from "../../../types/auth.types.ts"

const START = 1_700_000_000_000

const TOKENS: AuthTokens = {
  user: { id: "user-1", email: "user@example.com" },
  accessToken: "access",
  refreshToken: "refresh",
  expiresAt: START + 60 * 60 * 1000,
}

type SignInFn = (email: string, password: string) => Promise<AuthTokens>
type RefreshFn = (refreshToken: string) => Promise<AuthTokens>
type SignOutFn = (accessToken: string) => Promise<void>

async function setup() {
  const clock = { now: START }
  const sessions = new SessionStore(() => clock.now)
  const signIn = vi.fn<SignInFn>()
  const refresh = vi.fn<RefreshFn>()
  const signOut = vi.fn<SignOutFn>()
  const register = vi.fn<AuthService["register"]>()
  const resendSignupCode = vi.fn<AuthService["resendSignupCode"]>()
  const verifySignupCode = vi.fn<AuthService["verifySignupCode"]>()

  const moduleRef = await Test.createTestingModule({
    controllers: [AuthController],
    providers: [
      {
        provide: AuthService,
        useValue: { signIn, refresh, signOut, register, resendSignupCode, verifySignupCode },
      },
      { provide: SessionStore, useValue: sessions },
    ],
  }).compile()

  return {
    controller: moduleRef.get(AuthController),
    sessions,
    signIn,
    refresh,
    signOut,
    register,
    resendSignupCode,
    verifySignupCode,
  }
}

function createInput(expiresAt: number, tokens: Partial<AuthTokens> = {}): CreateSessionInput {
  return { ...TOKENS, ...tokens, expiresAt }
}

/** 由测试决定上游返回顺序，避免并发场景依赖计时器。 */
function deferRefresh() {
  let resolve!: (tokens: AuthTokens) => void
  const promise = new Promise<AuthTokens>((done) => {
    resolve = done
  })
  return { promise, resolve }
}

/** 捕获异步抛出的错误，避免在测试里用条件式 expect。 */
async function captureError(action: () => Promise<unknown>): Promise<HttpException> {
  try {
    await action()
  } catch (error) {
    return error as HttpException
  }
  throw new Error("Expected action to throw")
}

describe("AuthController.login", () => {
  it("成功时返回会话 id 并保存会话", async () => {
    const { controller, sessions, signIn } = await setup()
    signIn.mockResolvedValue(TOKENS)

    const result = await controller.login({ email: TOKENS.user.email, password: "123456" })

    expect(signIn).toHaveBeenCalledWith(TOKENS.user.email, "123456")
    expect(result).toHaveProperty("sessionId")
    expect(result.user).toEqual(TOKENS.user)
    expect(sessions.size).toBe(1)
  })

  it("凭据错误映射为 401", async () => {
    const { controller, sessions, signIn } = await setup()
    signIn.mockRejectedValue(
      new AuthApiError("Invalid login credentials", 400, "invalid_credentials"),
    )

    const error = await captureError(() =>
      controller.login({ email: "a@b.co", password: "123456" }),
    )

    expect(error.getStatus()).toBe(401)
    expect(sessions.size).toBe(0)
  })

  it("邮箱未验证映射为 403", async () => {
    const { controller, signIn } = await setup()
    signIn.mockRejectedValue(new AuthApiError("Email not confirmed", 400, "email_not_confirmed"))

    const error = await captureError(() =>
      controller.login({ email: "a@b.co", password: "123456" }),
    )

    expect(error.getStatus()).toBe(403)
  })

  it("限流映射为 429", async () => {
    const { controller, signIn } = await setup()
    signIn.mockRejectedValue(new AuthApiError("Too many requests", 429, "over_request_rate_limit"))

    const error = await captureError(() =>
      controller.login({ email: "a@b.co", password: "123456" }),
    )

    expect(error.getStatus()).toBe(429)
  })

  it("网络失败映射为 503", async () => {
    const { controller, signIn } = await setup()
    signIn.mockRejectedValue(new TypeError("fetch failed"))

    const error = await captureError(() =>
      controller.login({ email: "a@b.co", password: "123456" }),
    )

    expect(error.getStatus()).toBe(503)
  })
})

describe("AuthController.currentSession", () => {
  it("未临近到期时不刷新", async () => {
    const { controller, sessions, refresh } = await setup()
    const id = sessions.create(createInput(Date.now() + 60 * 60 * 1000))

    const result = await controller.currentSession({ sessionId: id, session: sessions.get(id)! })

    expect(refresh).not.toHaveBeenCalled()
    expect(result).toEqual({ sessionId: id, user: TOKENS.user })
  })

  it("临近到期时刷新并保留会话 id", async () => {
    const { controller, sessions, refresh } = await setup()
    const id = sessions.create(createInput(Date.now() + 30 * 1000))
    const next: AuthTokens = { ...TOKENS, accessToken: "access-2", refreshToken: "refresh-2" }
    refresh.mockResolvedValue(next)

    const result = await controller.currentSession({ sessionId: id, session: sessions.get(id)! })

    expect(refresh).toHaveBeenCalledWith("refresh")
    expect(result.sessionId).toBe(id)
    expect(sessions.get(id)?.accessToken).toBe("access-2")
  })

  it("刷新失败删除会话并返回 401", async () => {
    const { controller, sessions, refresh } = await setup()
    const id = sessions.create(createInput(Date.now() + 30 * 1000))
    refresh.mockRejectedValue(new AuthApiError("Token not found", 400, "refresh_token_not_found"))

    const error = await captureError(() =>
      controller.currentSession({ sessionId: id, session: sessions.get(id)! }),
    )

    expect(error.getStatus()).toBe(401)
    expect(sessions.get(id)).toBeUndefined()
  })

  it("同一会话合并并发续期，不同用户各自更新凭证", async () => {
    const { controller, sessions, refresh } = await setup()
    const expiresAt = Date.now() + 1000
    const secondUser = { id: "user-2", email: "second@example.com" }
    const first = sessions.create(createInput(expiresAt))
    const second = sessions.create(
      createInput(expiresAt, { user: secondUser, refreshToken: "second" }),
    )
    const firstRefresh = deferRefresh()
    const secondRefresh = deferRefresh()
    refresh.mockImplementation((token) =>
      token === "refresh" ? firstRefresh.promise : secondRefresh.promise,
    )

    const firstContext = { sessionId: first, session: sessions.get(first)! }
    const requests = [
      controller.currentSession(firstContext),
      controller.currentSession(firstContext),
      controller.currentSession({ sessionId: second, session: sessions.get(second)! }),
    ]
    expect(refresh.mock.calls).toEqual([["refresh"], ["second"]])
    secondRefresh.resolve({ ...TOKENS, user: secondUser, accessToken: "second-new" })
    firstRefresh.resolve({ ...TOKENS, accessToken: "first-new" })

    await expect(Promise.all(requests)).resolves.toEqual([
      { sessionId: first, user: TOKENS.user },
      { sessionId: first, user: TOKENS.user },
      { sessionId: second, user: secondUser },
    ])
    expect(sessions.get(first)?.accessToken).toBe("first-new")
    expect(sessions.get(second)?.accessToken).toBe("second-new")
  })

  it("续期返回其他用户身份时拒绝会话", async () => {
    const { controller, sessions, refresh } = await setup()
    const id = sessions.create(createInput(Date.now()))
    refresh.mockResolvedValue({ ...TOKENS, user: { ...TOKENS.user, id: "unexpected" } })

    const error = await captureError(() =>
      controller.currentSession({ sessionId: id, session: sessions.get(id)! }),
    )

    expect(error.getStatus()).toBe(401)
    expect(sessions.get(id)).toBeUndefined()
  })

  it("退出先完成时，迟到的续期返回 401，且不能恢复本地会话", async () => {
    const { controller, sessions, refresh, signOut } = await setup()
    const id = sessions.create(createInput(Date.now()))
    const pending = deferRefresh()
    refresh.mockReturnValue(pending.promise)
    const outcome = captureError(() =>
      controller.currentSession({ sessionId: id, session: sessions.get(id)! }),
    )

    await controller.logout(id)
    pending.resolve(TOKENS)

    expect((await outcome).getStatus()).toBe(401)
    expect(signOut).toHaveBeenCalledExactlyOnceWith(TOKENS.accessToken)
    expect(sessions.get(id)).toBeUndefined()
  })
})

describe("AuthController.logout", () => {
  it("命中时删本地并吊销上游", async () => {
    const { controller, sessions, signOut } = await setup()
    const id = sessions.create(createInput(Date.now() + 60 * 60 * 1000))
    signOut.mockResolvedValue(undefined)

    await controller.logout(id)

    expect(sessions.get(id)).toBeUndefined()
    expect(signOut).toHaveBeenCalledWith("access")
  })

  it("未知 id 与缺头都静默返回", async () => {
    const { controller, signOut } = await setup()

    await controller.logout("missing")
    await controller.logout(undefined)

    expect(signOut).not.toHaveBeenCalled()
  })

  it("重复登出幂等", async () => {
    const { controller, sessions, signOut } = await setup()
    const id = sessions.create(createInput(Date.now() + 60 * 60 * 1000))
    signOut.mockResolvedValue(undefined)

    await controller.logout(id)
    await controller.logout(id)

    expect(signOut).toHaveBeenCalledTimes(1)
  })

  it("重复请求头取第一个值", async () => {
    const { controller, sessions, signOut } = await setup()
    const id = sessions.create(createInput(Date.now() + 60 * 60 * 1000))
    signOut.mockResolvedValue(undefined)

    await controller.logout([id, "other"])

    expect(sessions.get(id)).toBeUndefined()
  })

  it("上游吊销失败仍删除本地会话", async () => {
    const { controller, sessions, signOut } = await setup()
    const id = sessions.create(createInput(Date.now() + 60 * 60 * 1000))
    signOut.mockRejectedValue(new Error("upstream down"))

    await expect(controller.logout(id)).resolves.toBeUndefined()
    expect(sessions.get(id)).toBeUndefined()
  })
})

describe("注册控制器", () => {
  const email = "new@example.com"
  const body = { email, password: "Secret-123" }

  it("发码与重发不建立会话，验证成功后建立 BFF 会话", async () => {
    const { controller, sessions, register, resendSignupCode, verifySignupCode } = await setup()
    await expect(controller.register(body)).resolves.toBeUndefined()
    await expect(controller.resendSignupCode({ email })).resolves.toBeUndefined()
    expect(sessions.size).toBe(0)
    verifySignupCode.mockResolvedValue(TOKENS)
    const session = await controller.verifySignupCode({ email, code: "00012345" })
    expect(session).toEqual({ sessionId: expect.any(String), user: TOKENS.user })
    expect(sessions.get(session.sessionId)?.accessToken).toBe(TOKENS.accessToken)
    expect(register).toHaveBeenCalledWith(email, body.password)
    expect(resendSignupCode).toHaveBeenCalledWith(email)
    expect(verifySignupCode).toHaveBeenCalledWith(email, "00012345")
    expect(sessions.size).toBe(1)
  })

  it("避免通过发码和重发响应暴露账号状态", async () => {
    const { controller, register, resendSignupCode } = await setup()
    register.mockRejectedValue(new AuthApiError("exists", 422, "user_already_exists"))
    resendSignupCode.mockRejectedValue(new AuthApiError("unknown", 404, "user_not_found"))
    await expect(controller.register(body)).resolves.toBeUndefined()
    await expect(controller.resendSignupCode({ email })).resolves.toBeUndefined()
  })

  it("映射弱密码、限流、无效验证码和上游故障", async () => {
    const { controller, register, resendSignupCode, verifySignupCode } = await setup()
    register.mockRejectedValueOnce(new AuthApiError("weak", 422, "weak_password"))
    register.mockRejectedValueOnce(new TypeError())
    resendSignupCode.mockRejectedValue(
      new AuthApiError("limited", 429, "over_email_send_rate_limit"),
    )
    verifySignupCode.mockRejectedValueOnce(new AuthApiError("expired", 403, "otp_expired"))
    verifySignupCode.mockRejectedValueOnce(new TypeError())
    expect((await captureError(() => controller.register(body))).getStatus()).toBe(400)
    expect((await captureError(() => controller.register(body))).getStatus()).toBe(503)
    expect((await captureError(() => controller.resendSignupCode({ email }))).getStatus()).toBe(429)
    expect(
      (
        await captureError(() => controller.verifySignupCode({ email, code: "00012345" }))
      ).getStatus(),
    ).toBe(400)
    expect(
      (
        await captureError(() => controller.verifySignupCode({ email, code: "00012345" }))
      ).getStatus(),
    ).toBe(503)
  })
})
