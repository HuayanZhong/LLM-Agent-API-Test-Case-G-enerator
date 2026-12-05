import { Controller, Get, Logger, Res, SerializeOptions } from "@nestjs/common"
import { readFileSync } from "node:fs"
import type { ServerResponse } from "node:http"
import { ApiExcludeController } from "@nestjs/swagger"
import { Test } from "@nestjs/testing"
import { AuthApiError } from "@supabase/supabase-js"
import { expect, it, vi } from "vitest"
import { AppModule } from "../../../app.module.ts"
import { configureHttpApplication } from "../../../bootstrap.ts"
import { BFF_CONFIG, type BffEnv } from "../../../config/config.ts"
import { REQUEST_ID_HEADER } from "../../../config/headers.ts"
import { AuthService } from "../services/auth.service.ts"
import { SessionStore } from "../providers/session.store.ts"
import { authSessionSchema } from "../dtos/auth-session.schema.ts"

const TEST_CONFIG: BffEnv = {
  BFF_PORT: 4000,
  SUPABASE_URL: "https://example.supabase.co",
  SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
  BFF_INTERNAL_TOKEN: "t".repeat(32),
  BACKEND_URL: "http://127.0.0.1:5000",
}

const protectedHandler = vi.fn<() => { ok: boolean }>(() => ({ ok: true }))

@Controller("test-boundary")
@ApiExcludeController()
class BoundaryController {
  @Get()
  protectedRoute() {
    return protectedHandler()
  }

  @Get("invalid-output")
  @SerializeOptions({ schema: authSessionSchema })
  invalidOutput() {
    return { sensitive: "fixture-secret" }
  }

  @Get("extra-output")
  @SerializeOptions({ schema: authSessionSchema })
  extraOutput() {
    return {
      sessionId: "fixture-session",
      user: { id: "new", email: "new@example.com", secret: "fixture-secret" },
      accessToken: "fixture-secret",
    }
  }

  @Get("unknown-error")
  unknownError() {
    throw new Error("fixture-secret")
  }

  @Get("pending")
  pending(@Res() response: ServerResponse) {
    response.writeHead(200)
    response.write("pending")
  }
}

it("通过真实 HTTP 路由注册、验证、恢复会话和退出", async () => {
  const email = "new@example.com"
  const code = "01234567"
  const tokens = {
    user: { id: "new", email },
    accessToken: "upstream-access",
    refreshToken: "upstream-refresh",
    expiresAt: Date.now() + 60 * 60 * 1000,
  }
  const auth = {
    signIn: vi
      .fn<AuthService["signIn"]>()
      .mockResolvedValueOnce({ ...tokens, user: { id: "new", email: "invalid" } })
      .mockResolvedValue(tokens),
    register: vi
      .fn<AuthService["register"]>()
      .mockRejectedValueOnce(new AuthApiError("weak", 422, "weak_password"))
      .mockRejectedValueOnce(new AuthApiError("disabled", 403, "signup_disabled"))
      .mockResolvedValueOnce(true)
      .mockResolvedValue(false),
    resendSignupCode: vi
      .fn<AuthService["resendSignupCode"]>()
      .mockRejectedValueOnce(new AuthApiError("rate limited", 429, "over_email_send_rate_limit"))
      .mockResolvedValue(undefined),
    verifySignupCode: vi
      .fn<AuthService["verifySignupCode"]>()
      .mockRejectedValueOnce(new AuthApiError("expired", 403, "otp_expired"))
      .mockResolvedValue(tokens),
    signOut: vi.fn<AuthService["signOut"]>().mockResolvedValue(undefined),
  }
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
    controllers: [BoundaryController],
  })
    .overrideProvider(BFF_CONFIG)
    .useValue(TEST_CONFIG)
    .overrideProvider(AuthService)
    .useValue(auth)
    .compile()
  const app = moduleRef.createNestApplication({ logger: false })
  configureHttpApplication(app)
  const accessLog = vi.spyOn(Logger.prototype, "log").mockImplementation(() => undefined)
  const errorLog = vi.spyOn(Logger.prototype, "error").mockImplementation(() => undefined)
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
    for (const allowedOrigin of ["http://localhost:3000", "app://bundle"]) {
      const preflight = await fetch(`${origin}/auth/login`, {
        method: "OPTIONS",
        headers: {
          origin: allowedOrigin,
          "access-control-request-method": "POST",
          "access-control-request-headers": "content-type,x-session-id",
        },
      })
      expect(preflight.status).toBe(204)
      expect(preflight.headers.get("access-control-allow-origin")).toBe(allowedOrigin)
      const health = await fetch(`${origin}/health`, { headers: { origin: allowedOrigin } })
      expect(health.status).toBe(200)
      expect(health.headers.get("access-control-expose-headers")?.toLowerCase()).toContain(
        REQUEST_ID_HEADER,
      )
      expect(await health.json()).toEqual({ status: "ok", service: "bff" })
    }
    const disallowed = await fetch(`${origin}/health`, {
      method: "OPTIONS",
      headers: { origin: "https://untrusted.example", "access-control-request-method": "GET" },
    })
    expect(disallowed.headers.has("access-control-allow-origin")).toBe(false)
    const apiDoc = await fetch(`${origin}/docs-json`)
    expect(apiDoc.status).toBe(200)
    expect(await apiDoc.json()).toEqual(
      JSON.parse(readFileSync(new URL("../../../../openapi.json", import.meta.url), "utf8")),
    )
    const blocked = await fetch(`${origin}/test-boundary`)
    expect(blocked.status).toBe(401)
    expect(protectedHandler).not.toHaveBeenCalled()
    expect(await blocked.json()).toMatchObject({
      statusCode: 401,
      code: "session_invalid",
      requestId: expect.any(String),
    })
    const badLogin = await post("login", { ...credentials, email: "invalid" })
    expect(badLogin.status).toBe(400)
    expect(await badLogin.json()).toMatchObject({
      code: "validation_failed",
      fields: [{ path: "email", code: "invalid_value" }],
    })
    expect(auth.signIn).not.toHaveBeenCalled()
    const malformed = await fetch(`${origin}/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: '{"password":"fixture-secret",',
    })
    expect(malformed.status).toBe(400)
    expect(await malformed.json()).toMatchObject({
      statusCode: 400,
      code: "http_400",
      requestId: malformed.headers.get(REQUEST_ID_HEADER),
    })
    expect(auth.signIn).not.toHaveBeenCalled()
    const invalidUpstream = await post("login", credentials)
    expect(invalidUpstream.status).toBe(500)
    expect(await invalidUpstream.json()).toMatchObject({ code: "internal_error" })
    expect(app.get(SessionStore).size).toBe(0)
    const login = await post("login", credentials)
    expect(login.status).toBe(200)
    expect(await login.json()).toEqual({
      sessionId: expect.any(String),
      user: { id: "new", email },
    })
    const weak = await post("register", credentials)
    expect(weak.status).toBe(400)
    expect(await weak.json()).toMatchObject({ statusCode: 400, code: "weak_password" })
    const disabled = await post("register", credentials)
    expect(disabled.status).toBe(403)
    expect(await disabled.json()).toMatchObject({ statusCode: 403, code: "signup_disabled" })
    const duplicate = await post("register", credentials)
    expect(duplicate.status).toBe(409)
    expect(await duplicate.json()).toMatchObject({
      statusCode: 409,
      code: "email_already_registered",
    })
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
    expect((await fetch(`${origin}/test-boundary`, { headers })).status).toBe(200)
    const extra = await fetch(`${origin}/test-boundary/extra-output`, { headers })
    expect(await extra.json()).toEqual({ sessionId: "fixture-session", user: { id: "new", email } })
    const pending = await fetch(`${origin}/test-boundary/pending`, { headers })
    const pendingId = pending.headers.get(REQUEST_ID_HEADER)
    await pending.body?.cancel()
    await vi.waitFor(() => {
      expect(accessLog).toHaveBeenCalledWith(
        expect.objectContaining({ requestId: pendingId, aborted: true }),
      )
    })
    expect(accessLog.mock.calls.filter(([entry]) => entry.requestId === pendingId)).toHaveLength(1)
    const failures: Response[] = []
    for (const path of ["invalid-output", "unknown-error"]) {
      const failure = await fetch(`${origin}/test-boundary/${path}`, { headers })
      expect(failure.status).toBe(500)
      const raw = await failure.text()
      expect(raw).not.toContain("fixture-secret")
      expect(JSON.parse(raw)).toMatchObject({
        code: "internal_error",
        requestId: failure.headers.get(REQUEST_ID_HEADER),
      })
      failures.push(failure)
    }
    const current = await fetch(`${origin}/auth/session`, { headers })
    expect(current.status).toBe(200)
    expect(await current.json()).toEqual(session)
    const logout = await fetch(`${origin}/auth/logout`, { method: "POST", headers })
    expect(logout.status).toBe(204)
    expect(await logout.text()).toBe("")
    expect((await fetch(`${origin}/auth/logout`, { method: "POST", headers })).status).toBe(204)
    expect(auth.signOut).toHaveBeenCalledWith("upstream-access")
    const signedOut = await fetch(`${origin}/auth/session`, { headers })
    expect(signedOut.status).toBe(401)
    await signedOut.text()
    for (const response of [login, logout, blocked, ...failures]) {
      expect(accessLog).toHaveBeenCalledWith(
        expect.objectContaining({
          requestId: response.headers.get(REQUEST_ID_HEADER),
          statusCode: response.status,
          durationMs: expect.any(Number),
        }),
      )
    }
    expect(JSON.stringify([...accessLog.mock.calls, ...errorLog.mock.calls])).not.toMatch(
      /fixture-secret|Secret-123|upstream-access|upstream-refresh/,
    )
    expect(JSON.stringify(accessLog.mock.calls)).not.toContain(session.sessionId)
  } finally {
    await app.close()
    accessLog.mockRestore()
    errorLog.mockRestore()
  }
})
