import { Test } from "@nestjs/testing"
import { describe, expect, it, vi } from "vitest"
import { AuthApiError } from "@supabase/supabase-js"
import type { HttpException } from "@nestjs/common"
import type { AuthSession } from "@workspace/types"
import { AuthController } from "../controllers/auth.controller.ts"
import { AuthService } from "../services/auth.service.ts"
import { SessionService } from "../services/session.service.ts"
import type { AuthTokens, RequestSession } from "../types/auth.types.ts"

const START = 1_700_000_000_000

const TOKENS: AuthTokens = {
  user: { id: "user-1", email: "user@example.com" },
  accessToken: "access",
  refreshToken: "refresh",
  expiresAt: START + 60 * 60 * 1000,
}

const SESSION: AuthSession = { sessionId: "session-1", user: TOKENS.user }

type SignInFn = (email: string, password: string) => Promise<AuthTokens>
type RegisterFn = AuthService["register"]
type ResendFn = AuthService["resendSignupCode"]
type VerifyFn = AuthService["verifySignupCode"]

async function setup() {
  const signIn = vi.fn<SignInFn>()
  const register = vi.fn<RegisterFn>()
  const resendSignupCode = vi.fn<ResendFn>()
  const verifySignupCode = vi.fn<VerifyFn>()
  const createSession = vi.fn<SessionService["createSession"]>().mockReturnValue(SESSION)
  const getSession = vi.fn<SessionService["getSession"]>().mockResolvedValue(SESSION)
  const logout = vi.fn<SessionService["logout"]>().mockResolvedValue(undefined)

  const moduleRef = await Test.createTestingModule({
    controllers: [AuthController],
    providers: [
      {
        provide: AuthService,
        useValue: { signIn, register, resendSignupCode, verifySignupCode },
      },
      { provide: SessionService, useValue: { createSession, getSession, logout } },
    ],
  }).compile()

  return {
    controller: moduleRef.get(AuthController),
    signIn,
    register,
    resendSignupCode,
    verifySignupCode,
    createSession,
    getSession,
    logout,
  }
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
  it("成功时把凭证交给会话服务", async () => {
    const { controller, signIn, createSession } = await setup()
    signIn.mockResolvedValue(TOKENS)

    const result = await controller.login({ email: TOKENS.user.email, password: "123456" })

    expect(signIn).toHaveBeenCalledWith(TOKENS.user.email, "123456")
    expect(createSession).toHaveBeenCalledWith(TOKENS)
    expect(result).toEqual(SESSION)
  })

  it("凭据错误映射为 401", async () => {
    const { controller, signIn, createSession } = await setup()
    signIn.mockRejectedValue(
      new AuthApiError("Invalid login credentials", 400, "invalid_credentials"),
    )

    const error = await captureError(() =>
      controller.login({ email: "a@b.co", password: "123456" }),
    )

    expect(error.getStatus()).toBe(401)
    expect(createSession).not.toHaveBeenCalled()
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
  it("把已解析的会话上下文原样交给 SessionService", async () => {
    const { controller, getSession } = await setup()
    const context: RequestSession = {
      sessionId: "session-1",
      session: { ...TOKENS, user: TOKENS.user, createdAt: START, lastSeenAt: START },
    }

    await expect(controller.currentSession(context)).resolves.toEqual(SESSION)

    expect(getSession).toHaveBeenCalledWith(context)
  })
})

describe("AuthController.logout", () => {
  it("把请求头归一化后交给 SessionService", async () => {
    const { controller, logout } = await setup()

    await controller.logout("session-1")
    await controller.logout(["session-1", "other"])
    await controller.logout(undefined)

    expect(logout.mock.calls).toEqual([["session-1"], ["session-1"], [undefined]])
  })
})

describe("注册控制器", () => {
  const email = "new@example.com"
  const body = { email, password: "Secret-123" }

  it("发码与重发不建立会话，验证成功后交给会话服务", async () => {
    const { controller, register, resendSignupCode, verifySignupCode, createSession } =
      await setup()
    await expect(controller.register(body)).resolves.toBeUndefined()
    await expect(controller.resendSignupCode({ email })).resolves.toBeUndefined()
    expect(createSession).not.toHaveBeenCalled()

    verifySignupCode.mockResolvedValue(TOKENS)
    const session = await controller.verifySignupCode({ email, code: "00012345" })

    expect(session).toEqual(SESSION)
    expect(register).toHaveBeenCalledWith(email, body.password)
    expect(resendSignupCode).toHaveBeenCalledWith(email)
    expect(verifySignupCode).toHaveBeenCalledWith(email, "00012345")
    expect(createSession).toHaveBeenCalledTimes(1)
    expect(createSession).toHaveBeenCalledWith(TOKENS)
  })

  it("重复注册映射为 409 公开码", async () => {
    const { controller, register } = await setup()
    register.mockRejectedValue(new AuthApiError("exists", 422, "user_already_exists"))

    const duplicate = await captureError(() => controller.register(body))
    expect(duplicate.getStatus()).toBe(409)
    expect(duplicate.getResponse()).toMatchObject({ code: "email_already_registered" })
  })

  it("服务层返回重复信号时返回 409", async () => {
    const { controller, register } = await setup()
    register.mockResolvedValue(true)

    const duplicate = await captureError(() => controller.register(body))
    expect(duplicate.getStatus()).toBe(409)
    expect(duplicate.getResponse()).toMatchObject({ code: "email_already_registered" })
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
