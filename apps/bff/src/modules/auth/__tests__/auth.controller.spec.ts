import { Test } from "@nestjs/testing"
import { describe, expect, it, vi } from "vitest"
import type { AuthSession } from "@workspace/types"
import { PublicHttpError } from "../../../common/exceptions/public-http-error.exception.ts"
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
  const register = vi.fn<RegisterFn>().mockResolvedValue(undefined)
  const resendSignupCode = vi.fn<ResendFn>().mockResolvedValue(undefined)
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

describe("AuthController.login", () => {
  it("成功时把凭证交给会话服务", async () => {
    const { controller, signIn, createSession } = await setup()
    signIn.mockResolvedValue(TOKENS)

    const result = await controller.login({ email: TOKENS.user.email, password: "123456" })

    expect(signIn).toHaveBeenCalledWith(TOKENS.user.email, "123456")
    expect(createSession).toHaveBeenCalledWith(TOKENS)
    expect(result).toEqual(SESSION)
  })

  it("服务层抛出的公开错误原样传给 HTTP 层，不创建会话", async () => {
    const { controller, signIn, createSession } = await setup()
    const error = new PublicHttpError(401, "invalid_credentials", "邮箱或密码错误")
    signIn.mockRejectedValue(error)

    await expect(controller.login({ email: "a@b.co", password: "123456" })).rejects.toBe(error)
    expect(createSession).not.toHaveBeenCalled()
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
    verifySignupCode.mockResolvedValue(TOKENS)

    await expect(controller.register(body)).resolves.toBeUndefined()
    await expect(controller.resendSignupCode({ email })).resolves.toBeUndefined()

    const session = await controller.verifySignupCode({ email, code: "00012345" })

    expect(session).toEqual(SESSION)
    expect(register).toHaveBeenCalledWith(email, body.password)
    expect(resendSignupCode).toHaveBeenCalledWith(email)
    expect(verifySignupCode).toHaveBeenCalledWith(email, "00012345")
    expect(createSession).toHaveBeenCalledTimes(1)
    expect(createSession).toHaveBeenCalledWith(TOKENS)
  })

  it("服务层抛出的公开错误直接传到 HTTP 层", async () => {
    const { controller, register, resendSignupCode, verifySignupCode } = await setup()
    const duplicate = new PublicHttpError(409, "email_already_registered", "该邮箱已注册")
    const weak = new PublicHttpError(400, "weak_password", "密码不符合要求")
    const invalidCode = new PublicHttpError(400, "invalid_code", "验证码无效或已过期")
    register.mockRejectedValueOnce(duplicate).mockRejectedValueOnce(weak)
    resendSignupCode.mockRejectedValueOnce(new PublicHttpError(429, "rate_limited", "请求过于频繁"))
    verifySignupCode.mockRejectedValueOnce(invalidCode)

    await expect(controller.register(body)).rejects.toBe(duplicate)
    await expect(controller.register(body)).rejects.toBe(weak)
    await expect(controller.resendSignupCode({ email })).rejects.toMatchObject({
      body: { code: "rate_limited" },
    })
    await expect(controller.verifySignupCode({ email, code: "00012345" })).rejects.toBe(invalidCode)
  })
})
