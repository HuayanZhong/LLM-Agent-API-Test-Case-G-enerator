import { StandardSchemaValidationPipe } from "@nestjs/common"
import { Test } from "@nestjs/testing"
import { AuthApiError } from "@supabase/supabase-js"
import { expect, it, vi } from "vitest"
import { AppModule } from "../../../app.module.ts"
import { BFF_CONFIG, type BffEnv } from "../../../config/config.ts"
import { AuthService } from "../auth.service.ts"

const TEST_CONFIG: BffEnv = {
  BFF_PORT: 4000,
  SUPABASE_URL: "https://example.supabase.co",
  SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
  BFF_INTERNAL_TOKEN: "t".repeat(32),
  BACKEND_URL: "http://127.0.0.1:5000",
}

it("通过真实 HTTP 路由注册、验证、恢复会话和退出", async () => {
  const email = "new@example.com"
  const code = "01234567"
  const auth = {
    register: vi
      .fn<AuthService["register"]>()
      .mockRejectedValueOnce(new AuthApiError("weak", 422, "weak_password"))
      .mockRejectedValueOnce(new AuthApiError("disabled", 403, "signup_disabled"))
      .mockResolvedValue(undefined),
    resendSignupCode: vi
      .fn<AuthService["resendSignupCode"]>()
      .mockRejectedValueOnce(new AuthApiError("rate limited", 429, "over_email_send_rate_limit"))
      .mockResolvedValue(undefined),
    verifySignupCode: vi
      .fn<AuthService["verifySignupCode"]>()
      .mockRejectedValueOnce(new AuthApiError("expired", 403, "otp_expired"))
      .mockResolvedValue({
        user: { id: "new", email },
        accessToken: "upstream-access",
        refreshToken: "upstream-refresh",
        expiresAt: Date.now() + 60 * 60 * 1000,
      }),
    signOut: vi.fn<AuthService["signOut"]>().mockResolvedValue(undefined),
  }
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(BFF_CONFIG)
    .useValue(TEST_CONFIG)
    .overrideProvider(AuthService)
    .useValue(auth)
    .compile()
  const app = moduleRef.createNestApplication({ logger: false })
  app.useGlobalPipes(new StandardSchemaValidationPipe())
  try {
    // 使用临时回环端口验证校验管道、HTTP 序列化及 SessionGuard，只模拟 Supabase 边界。
    await app.listen(0, "127.0.0.1")
    const origin = await app.getUrl()
    const post = (path: string, body: object) =>
      fetch(`${origin}/auth/${path}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      })

    const credentials = { email, password: "Secret-123" }
    const weak = await post("register", credentials)
    expect(weak.status).toBe(400)
    expect(await weak.json()).toMatchObject({ statusCode: 400, code: "weak_password" })
    const disabled = await post("register", credentials)
    expect(disabled.status).toBe(403)
    expect(await disabled.json()).toMatchObject({ statusCode: 403, code: "signup_disabled" })
    const signup = await post("register", credentials)
    expect(signup.status).toBe(204)
    expect(await signup.text()).toBe("")

    const limited = await post("register/resend", { email })
    expect(limited.status).toBe(429)
    expect(await limited.json()).toMatchObject({ statusCode: 429 })
    expect((await post("register/resend", { email })).status).toBe(204)

    const invalid = await post("register/verify", { email, code: "123456" })
    expect(invalid.status).toBe(400)
    expect(await invalid.json()).toMatchObject({ statusCode: 400, message: expect.any(Array) })
    expect(auth.verifySignupCode).not.toHaveBeenCalled()

    const expired = await post("register/verify", { email, code })
    expect(expired.status).toBe(400)
    expect(await expired.json()).toMatchObject({ statusCode: 400, message: expect.any(String) })
    const verified = await post("register/verify", { email, code })
    expect(verified.status).toBe(200)
    const session = (await verified.json()) as { sessionId: string }
    expect(session).toEqual({ sessionId: expect.any(String), user: { id: "new", email } })
    expect(auth.verifySignupCode).toHaveBeenCalledWith(email, code)

    const headers = { "x-session-id": session.sessionId }
    const current = await fetch(`${origin}/auth/session`, { headers })
    expect(current.status).toBe(200)
    expect(await current.json()).toEqual(session)
    expect((await fetch(`${origin}/auth/logout`, { method: "POST", headers })).status).toBe(204)
    expect(auth.signOut).toHaveBeenCalledWith("upstream-access")
    const signedOut = await fetch(`${origin}/auth/session`, { headers })
    expect(signedOut.status).toBe(401)
    await signedOut.text()
  } finally {
    await app.close()
  }
})
