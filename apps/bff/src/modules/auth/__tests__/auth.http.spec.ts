import {
  Controller,
  Get,
  Logger,
  Res,
  SerializeOptions,
  type INestApplication,
} from "@nestjs/common"
import { readFileSync } from "node:fs"
import type { ServerResponse } from "node:http"
import { ApiExcludeController } from "@nestjs/swagger"
import { Test } from "@nestjs/testing"
import {
  AuthApiError,
  AuthRetryableFetchError,
  AuthWeakPasswordError,
  type SupabaseClient,
} from "@supabase/supabase-js"
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from "vitest"
import { AppModule } from "../../../app.module.ts"
import { configureHttpApplication } from "../../../bootstrap.ts"
import { BFF_CONFIG } from "../../../config/config.ts"
import { TEST_CONFIG } from "../../../config/__tests__/test-config.ts"
import { REQUEST_ID_HEADER } from "../../../config/headers.ts"
import { authSessionSchema } from "../dtos/auth-session.schema.ts"
import { SessionGuard } from "../guards/session.guard.ts"
import { SESSION_CLOCK } from "../providers/session-clock.ts"
import { SessionStore } from "../providers/session.store.ts"
import {
  SUPABASE_CLIENT_FACTORY,
  type SupabaseClientFactory,
} from "../providers/supabase-client.factory.ts"
import { createSupabaseAuthStub, type SupabaseAuthStub } from "./supabase-auth-stub.ts"

const START = 1_700_000_000_000
const EMAIL = "new@example.com"
const CODE = "01234567"
const CREDENTIALS = { email: EMAIL, password: "Secret-123" }

/** 假 Supabase auth 客户端：只模拟外部边界，真实 AuthService / mapper / SessionService 照常运行。 */
interface SupabaseStub {
  auth: SupabaseAuthStub
  signOutFetch: Mock<typeof fetch>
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
      user: { id: "new", email: EMAIL, secret: "fixture-secret" },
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

  @Get("late-error")
  lateError(@Res() response: ServerResponse) {
    response.writeHead(200)
    response.write("partial")
    throw new Error("after-headers")
  }
}

function createSupabaseStub(): SupabaseStub {
  return {
    auth: createSupabaseAuthStub(),
    signOutFetch: vi.fn<typeof fetch>(),
  }
}

function sessionPayload(
  expiresIn = 3600,
  sessionOverrides: Partial<{ access_token: string; refresh_token: string }> = {},
): { data: object; error: null } {
  return {
    data: {
      user: { id: "new", email: EMAIL },
      session: {
        access_token: "upstream-access",
        refresh_token: "upstream-refresh",
        ...sessionOverrides,
        expires_at: Math.floor((START + expiresIn * 1000) / 1000),
        expires_in: expiresIn,
      },
    },
    error: null,
  }
}

interface TestContext {
  origin: string
  supabase: SupabaseStub
  app: INestApplication
  accessLog: ReturnType<typeof vi.spyOn>
  errorLog: ReturnType<typeof vi.spyOn>
}

let context: TestContext

function createTestModule(options: {
  supabase: SupabaseStub
  clock: { now: number }
  guard?: unknown
}) {
  const builder = Test.createTestingModule({
    imports: [AppModule],
    controllers: [BoundaryController],
  })
    .overrideProvider(BFF_CONFIG)
    .useValue(TEST_CONFIG)
    .overrideProvider(SUPABASE_CLIENT_FACTORY)
    .useValue(
      (() =>
        ({
          auth: options.supabase.auth,
        }) as unknown as SupabaseClient) as SupabaseClientFactory,
    )
    .overrideProvider(SESSION_CLOCK)
    .useValue(() => options.clock.now)
  return options.guard === undefined
    ? builder
    : builder.overrideProvider(SessionGuard).useValue(options.guard)
}

async function boot(): Promise<TestContext> {
  const supabase = createSupabaseStub()
  const clock = { now: START }
  const realFetch = globalThis.fetch
  // 本地路由仍走真实 fetch；发往 Supabase 的登出请求交给 stub，真实 AuthService.signOut 路径照常运行。
  vi.stubGlobal("fetch", (input: string | URL | Request, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url
    return url.startsWith("https://example.supabase.co")
      ? supabase.signOutFetch(input, init)
      : realFetch(input, init)
  })
  const moduleRef = await createTestModule({ supabase, clock }).compile()
  const app = moduleRef.createNestApplication({ logger: false })
  configureHttpApplication(app)
  const accessLog = vi.spyOn(Logger.prototype, "log").mockImplementation(() => undefined)
  const errorLog = vi.spyOn(Logger.prototype, "error").mockImplementation(() => undefined)
  // 临时回环端口验证校验管道、HTTP 序列化及 SessionGuard；外部边界只替换 Supabase。
  await app.listen(0, "127.0.0.1")
  const origin = await app.getUrl()
  return { origin, supabase, app, accessLog, errorLog }
}

const post = (path: string, body: unknown) =>
  fetch(`${context.origin}/auth/${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  })

const postRaw = (path: string, raw: string) =>
  fetch(`${context.origin}/auth/${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: raw,
  })

async function loginAndGetSession(expiresIn = 3600): Promise<{
  session: { sessionId: string; user: object }
  headers: { "x-session-id": string }
}> {
  context.supabase.auth.signInWithPassword.mockResolvedValueOnce(sessionPayload(expiresIn))
  const response = await post("login", CREDENTIALS)
  expect(response.status).toBe(200)
  const session = (await response.json()) as { sessionId: string; user: object }
  return { session, headers: { "x-session-id": session.sessionId } }
}

beforeEach(async () => {
  context = await boot()
})

afterEach(async () => {
  await context.app.close()
  context.accessLog.mockRestore()
  context.errorLog.mockRestore()
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

describe("CORS 与健康检查", () => {
  it("允许两个渲染来源预检并暴露请求 ID", async () => {
    for (const allowedOrigin of ["http://localhost:3000", "app://bundle"]) {
      const preflight = await fetch(`${context.origin}/auth/login`, {
        method: "OPTIONS",
        headers: {
          origin: allowedOrigin,
          "access-control-request-method": "POST",
          "access-control-request-headers": "content-type,x-session-id",
        },
      })
      expect(preflight.status).toBe(204)
      expect(preflight.headers.get("access-control-allow-origin")).toBe(allowedOrigin)
      const health = await fetch(`${context.origin}/health`, { headers: { origin: allowedOrigin } })
      expect(health.status).toBe(200)
      expect(health.headers.get("access-control-expose-headers")?.toLowerCase()).toContain(
        REQUEST_ID_HEADER,
      )
      expect(await health.json()).toEqual({ status: "ok", service: "bff" })
    }
  })

  it("其他来源不发跨域授权", async () => {
    const disallowed = await fetch(`${context.origin}/health`, {
      method: "OPTIONS",
      headers: { origin: "https://untrusted.example", "access-control-request-method": "GET" },
    })
    expect(disallowed.headers.has("access-control-allow-origin")).toBe(false)
  })
})

describe("OpenAPI 与守卫", () => {
  it("文档与仓库快照一致", async () => {
    const apiDoc = await fetch(`${context.origin}/docs-json`)
    expect(apiDoc.status).toBe(200)
    expect(await apiDoc.json()).toEqual(
      JSON.parse(readFileSync(new URL("../../../../openapi.json", import.meta.url), "utf8")),
    )
  })

  it("未声明公开的受保护路由缺少会话返回 401 且不执行处理", async () => {
    const blocked = await fetch(`${context.origin}/test-boundary`)
    expect(blocked.status).toBe(401)
    expect(protectedHandler).not.toHaveBeenCalled()
    expect(await blocked.json()).toMatchObject({
      statusCode: 401,
      code: "session_invalid",
      requestId: expect.any(String),
    })
  })

  it("测试可以覆盖全局 SessionGuard", async () => {
    const moduleRef = await createTestModule({
      supabase: createSupabaseStub(),
      clock: { now: START },
      guard: { canActivate: () => true },
    }).compile()
    expect(moduleRef.get(SessionGuard)).toEqual({ canActivate: expect.any(Function) })
    await moduleRef.close()
  })
})

describe("登录", () => {
  it("邮箱格式错误返回 400 validation_failed 且不调用上游", async () => {
    const badLogin = await post("login", { ...CREDENTIALS, email: "invalid" })
    expect(badLogin.status).toBe(400)
    expect(await badLogin.json()).toMatchObject({
      code: "validation_failed",
      fields: [{ path: "email", code: "invalid_value" }],
    })
    expect(context.supabase.auth.signInWithPassword).not.toHaveBeenCalled()
  })

  it("非法 JSON 返回 400 http_400 并带请求 ID", async () => {
    const malformed = await postRaw("login", '{"password":"fixture-secret",')
    expect(malformed.status).toBe(400)
    expect(await malformed.json()).toMatchObject({
      statusCode: 400,
      code: "http_400",
      requestId: malformed.headers.get(REQUEST_ID_HEADER),
    })
  })

  it.each([
    [
      "凭据错误",
      new AuthApiError("Invalid login credentials", 400, "invalid_credentials"),
      401,
      "invalid_credentials",
    ],
    [
      "邮箱未验证",
      new AuthApiError("Email not confirmed", 400, "email_not_confirmed"),
      403,
      "email_not_confirmed",
    ],
    ["账号封禁", new AuthApiError("User banned", 403, "user_banned"), 403, "account_unavailable"],
    [
      "限流",
      new AuthApiError("Too many requests", 429, "over_request_rate_limit"),
      429,
      "rate_limited",
    ],
    ["上游不可达", new AuthRetryableFetchError("Failed to fetch", 0), 503, "auth_unavailable"],
    [
      "超时中止",
      Object.assign(new Error("timed out"), { name: "TimeoutError" }),
      503,
      "auth_unavailable",
    ],
    [
      "未映射上游错误",
      new AuthApiError("Something new", 400, "unexpected_code"),
      502,
      "auth_bad_gateway",
    ],
  ])("上游%s映射为 %i %s", async (_name, error, status, code) => {
    context.supabase.auth.signInWithPassword.mockResolvedValue({
      data: { user: null, session: null },
      error,
    })
    const response = await post("login", CREDENTIALS)
    expect(response.status).toBe(status)
    expect(await response.json()).toMatchObject({ statusCode: status, code })
    expect(context.app.get(SessionStore).size).toBe(0)
  })

  it("登录成功返回公开会话且不泄露 token", async () => {
    const { session } = await loginAndGetSession()
    expect(session).toEqual({ sessionId: expect.any(String), user: { id: "new", email: EMAIL } })
    expect(JSON.stringify(session)).not.toMatch(/upstream-access|upstream-refresh/)
    expect(context.app.get(SessionStore).size).toBe(1)
  })
})

describe("注册路由", () => {
  it("重复注册（用户已存在错误）返回 409 email_already_registered", async () => {
    context.supabase.auth.signUp.mockResolvedValue({
      data: { user: null, session: null },
      error: new AuthApiError("User already registered", 422, "user_already_exists"),
    })
    const response = await post("register", CREDENTIALS)
    expect(response.status).toBe(409)
    expect(await response.json()).toMatchObject({ code: "email_already_registered" })
  })

  it("空 identities 的混淆用户也返回 409 email_already_registered", async () => {
    context.supabase.auth.signUp.mockResolvedValue({
      data: { user: { identities: [] }, session: null },
      error: null,
    })
    const response = await post("register", CREDENTIALS)
    expect(response.status).toBe(409)
    expect(await response.json()).toMatchObject({ code: "email_already_registered" })
  })

  it("SDK 弱密码错误类型返回 400 weak_password", async () => {
    context.supabase.auth.signUp.mockResolvedValue({
      data: { user: null, session: null },
      error: new AuthWeakPasswordError("weak", 422, ["length"]),
    })
    const response = await post("register", CREDENTIALS)
    expect(response.status).toBe(400)
    expect(await response.json()).toMatchObject({ code: "weak_password" })
  })

  it.each([
    [
      "邮箱地址无效",
      new AuthApiError("bad address", 400, "email_address_invalid"),
      400,
      "email_address_invalid",
    ],
    [
      "发信受限",
      new AuthApiError("not authorized", 403, "email_address_not_authorized"),
      403,
      "email_address_not_authorized",
    ],
    ["关闭注册", new AuthApiError("disabled", 403, "signup_disabled"), 403, "signup_disabled"],
    ["上游不可达", new AuthRetryableFetchError("Failed to fetch", 0), 503, "auth_unavailable"],
  ])("%s 返回公开码", async (_name, error, status, code) => {
    context.supabase.auth.signUp.mockResolvedValue({ data: { user: null, session: null }, error })
    const response = await post("register", CREDENTIALS)
    expect(response.status).toBe(status)
    expect(await response.json()).toMatchObject({ code })
  })

  it("新邮箱注册成功返回 204 空体", async () => {
    context.supabase.auth.signUp.mockResolvedValue({
      data: { user: { identities: [{}] }, session: null },
      error: null,
    })
    const response = await post("register", CREDENTIALS)
    expect(response.status).toBe(204)
    expect(await response.text()).toBe("")
  })

  it("重发受限返回 429 rate_limited，成功返回 204", async () => {
    context.supabase.auth.resend
      .mockResolvedValueOnce({
        data: null,
        error: new AuthApiError("rate limited", 429, "over_email_send_rate_limit"),
      })
      .mockResolvedValueOnce({ data: null, error: null })

    const limited = await post("register/resend", { email: EMAIL })
    expect(limited.status).toBe(429)
    expect(await limited.json()).toMatchObject({ code: "rate_limited" })
    expect((await post("register/resend", { email: EMAIL })).status).toBe(204)
  })

  it("验证码格式错误返回 400 且不调用上游", async () => {
    const invalid = await post("register/verify", { email: EMAIL, code: "123456" })
    expect(invalid.status).toBe(400)
    expect(await invalid.json()).toMatchObject({
      code: "validation_failed",
      fields: [{ path: "code", code: "invalid_value" }],
    })
    expect(context.supabase.auth.verifyOtp).not.toHaveBeenCalled()
  })

  it("验证码被拒绝返回 400 invalid_code", async () => {
    context.supabase.auth.verifyOtp.mockResolvedValue({
      data: { user: null, session: null },
      error: new AuthApiError("expired", 403, "otp_expired"),
    })
    const response = await post("register/verify", { email: EMAIL, code: CODE })
    expect(response.status).toBe(400)
    expect(await response.json()).toMatchObject({ code: "invalid_code" })
  })

  it("验证码确认成功建立会话", async () => {
    context.supabase.auth.verifyOtp.mockResolvedValue(sessionPayload())
    const response = await post("register/verify", { email: EMAIL, code: CODE })
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      sessionId: expect.any(String),
      user: { id: "new", email: EMAIL },
    })
  })
})

describe("会话查询与续期", () => {
  it("有效会话返回与登录相同的摘要，临近到期时会刷新", async () => {
    const { session, headers } = await loginAndGetSession(30)

    context.supabase.auth.refreshSession.mockResolvedValueOnce(
      sessionPayload(3600, {
        access_token: "upstream-access-2",
        refresh_token: "upstream-refresh-2",
      }),
    )
    const response = await fetch(`${context.origin}/auth/session`, { headers })
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual(session)
    expect(context.supabase.auth.refreshSession).toHaveBeenCalledWith({
      refresh_token: "upstream-refresh",
    })
  })

  it("续期失败返回 401 session_invalid", async () => {
    const { headers } = await loginAndGetSession(30)

    context.supabase.auth.refreshSession.mockResolvedValueOnce({
      data: { user: null, session: null },
      error: new AuthApiError("revoked", 400, "refresh_token_not_found"),
    })
    const response = await fetch(`${context.origin}/auth/session`, { headers })
    expect(response.status).toBe(401)
    expect(await response.json()).toMatchObject({ code: "session_invalid" })
  })
})

describe("登出", () => {
  it("登出删除本地会话并吊销上游；重复登出仍返回 204", async () => {
    const { headers } = await loginAndGetSession()
    context.supabase.signOutFetch.mockResolvedValue(new Response(null, { status: 204 }))

    const logout = await fetch(`${context.origin}/auth/logout`, { method: "POST", headers })
    expect(logout.status).toBe(204)
    expect(await logout.text()).toBe("")
    expect((await fetch(`${context.origin}/auth/logout`, { method: "POST", headers })).status).toBe(
      204,
    )
    expect(context.supabase.signOutFetch).toHaveBeenCalledWith(
      "https://example.supabase.co/auth/v1/logout?scope=local",
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    )
    expect(context.app.get(SessionStore).size).toBe(0)
    const signedOut = await fetch(`${context.origin}/auth/session`, { headers })
    expect(signedOut.status).toBe(401)
    expect(await signedOut.json()).toMatchObject({ code: "session_invalid" })
  })
})

describe("序列化、异常与日志", () => {
  it("响应序列化剔除多余字段，非法输出返回 500 internal_error 且不泄露细节", async () => {
    const { headers } = await loginAndGetSession()

    const extra = await fetch(`${context.origin}/test-boundary/extra-output`, { headers })
    expect(await extra.json()).toEqual({
      sessionId: "fixture-session",
      user: { id: "new", email: EMAIL },
    })

    const failures: Response[] = []
    for (const path of ["invalid-output", "unknown-error"]) {
      const failure = await fetch(`${context.origin}/test-boundary/${path}`, { headers })
      expect(failure.status).toBe(500)
      const raw = await failure.text()
      expect(raw).not.toContain("fixture-secret")
      expect(JSON.parse(raw)).toMatchObject({
        code: "internal_error",
        requestId: failure.headers.get(REQUEST_ID_HEADER),
      })
      failures.push(failure)
    }
    for (const failure of failures) {
      expect(context.errorLog).toHaveBeenCalledWith(
        "请求处理失败",
        expect.objectContaining({
          requestId: failure.headers.get(REQUEST_ID_HEADER),
          statusCode: 500,
          code: "internal_error",
          exception: expect.any(String),
        }),
      )
    }
  })

  it("客户端提前断开时访问日志记录 aborted 且只记一次", async () => {
    const { headers } = await loginAndGetSession()
    const pending = await fetch(`${context.origin}/test-boundary/pending`, { headers })
    const pendingId = pending.headers.get(REQUEST_ID_HEADER)
    await pending.body?.cancel()
    await vi.waitFor(() => {
      expect(context.accessLog).toHaveBeenCalledWith(
        "request completed",
        expect.objectContaining({ requestId: pendingId, aborted: true }),
      )
    })
    expect(
      context.accessLog.mock.calls.filter(
        (call: unknown[]) =>
          (call[1] as { requestId?: string } | undefined)?.requestId === pendingId,
      ),
    ).toHaveLength(1)
  })

  it("响应头发出后抛错不改写已发送内容，并记录 response_already_sent", async () => {
    const { headers } = await loginAndGetSession()
    const response = await fetch(`${context.origin}/test-boundary/late-error`, { headers })
    expect(response.status).toBe(200)
    expect(await response.text()).toBe("partial")
    await vi.waitFor(() => {
      expect(context.errorLog).toHaveBeenCalledWith(
        "响应已开始发送后发生异常",
        expect.objectContaining({
          statusCode: 500,
          code: "response_already_sent",
          exception: "Error",
        }),
      )
    })
  })

  it("访问日志记录请求 ID、方法、状态与耗时，且日志不含凭证或请求体", async () => {
    const { session, headers } = await loginAndGetSession()
    const response = await fetch(`${context.origin}/health`, { headers })
    const requestId = response.headers.get(REQUEST_ID_HEADER)

    await vi.waitFor(() => {
      expect(context.accessLog).toHaveBeenCalledWith(
        "request completed",
        expect.objectContaining({
          requestId,
          method: "GET",
          statusCode: 200,
          durationMs: expect.any(Number),
        }),
      )
    })
    expect(
      JSON.stringify([...context.accessLog.mock.calls, ...context.errorLog.mock.calls]),
    ).not.toMatch(/fixture-secret|Secret-123|upstream-access|upstream-refresh/)
    expect(JSON.stringify(context.accessLog.mock.calls)).not.toContain(session.sessionId)
  })
})
