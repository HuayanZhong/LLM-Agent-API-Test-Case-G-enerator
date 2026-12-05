import { afterEach, expect, it, vi } from "vitest"
import {
  authInvalidFields,
  authStatus,
  getSession,
  login,
  logout,
  requestSignupCode,
  resendSignupCode,
  signupErrorCode,
  verifySignupCode,
} from "@/features/auth/auth-api"

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

it("按 BFF 契约发送认证请求并接受 204 退出响应", async () => {
  vi.stubEnv("NEXT_PUBLIC_BFF_URL", "http://127.0.0.1:4000")
  const session = { sessionId: "opaque", user: { id: "user", email: "test@example.com" } }
  const fetch = vi.fn<(request: Request) => Promise<Response>>()
  // ky 完成请求后会释放请求体，因此在模拟传输时读取并保存副本。
  let loginBody: unknown
  fetch.mockImplementationOnce(async (request) => {
    loginBody = await request.json()
    return Response.json(session)
  })
  fetch.mockResolvedValueOnce(Response.json(session))
  fetch.mockResolvedValueOnce(new Response(null, { status: 204 }))
  vi.stubGlobal("fetch", fetch)
  const { signal } = new AbortController()

  await expect(login(session.user.email, "password", signal)).resolves.toEqual(session)
  await expect(getSession(session.sessionId, signal)).resolves.toEqual(session)
  await expect(logout(session.sessionId)).resolves.toBeUndefined()

  const [loginRequest, sessionRequest, logoutRequest] = fetch.mock.calls.map(([request]) => request)
  if (!loginRequest || !sessionRequest || !logoutRequest) throw new Error("Expected three requests")
  expect(loginRequest.method).toBe("POST")
  expect(loginRequest.url).toBe("http://127.0.0.1:4000/auth/login")
  expect(loginBody).toEqual({ email: session.user.email, password: "password" })
  expect(sessionRequest.method).toBe("GET")
  expect(new URL(sessionRequest.url).pathname).toBe("/auth/session")
  expect(sessionRequest.headers.get("x-session-id")).toBe("opaque")
  expect(logoutRequest.method).toBe("POST")
  expect(new URL(logoutRequest.url).pathname).toBe("/auth/logout")
  expect(logoutRequest.headers.get("x-session-id")).toBe("opaque")
})

it("保留 HTTP 状态并关闭自动重试", async () => {
  const fetch = vi
    .fn<typeof globalThis.fetch>()
    .mockResolvedValue(new Response(null, { status: 503 }))
  vi.stubGlobal("fetch", fetch)
  await expect(getSession("opaque", new AbortController().signal).catch(authStatus)).resolves.toBe(
    503,
  )
  expect(fetch).toHaveBeenCalledTimes(1)
  expect(authStatus(new Error())).toBeUndefined()
})

it("读取稳定字段错误，兼容旧错误体和无正文的响应", async () => {
  const fetch = vi.fn<typeof globalThis.fetch>()
  fetch.mockResolvedValueOnce(
    Response.json(
      {
        code: "validation_failed",
        fields: [
          { path: "email", code: "invalid_value" },
          { path: "password", code: "unknown" },
          { path: 12, code: "invalid_value" },
          null,
        ],
      },
      { status: 400 },
    ),
  )
  fetch.mockResolvedValueOnce(Response.json({ message: ["legacy"] }, { status: 400 }))
  fetch.mockResolvedValueOnce(new Response(null, { status: 503 }))
  vi.stubGlobal("fetch", fetch)
  const { signal } = new AbortController()

  await expect(login("bad", "secret", signal).catch(authInvalidFields)).resolves.toEqual(["email"])
  await expect(login("bad", "secret", signal).catch(authInvalidFields)).resolves.toEqual([])
  await expect(login("bad", "secret", signal).catch(authInvalidFields)).resolves.toEqual([])
})

it("注册请求按契约发送并保留公开错误码和八位验证码", async () => {
  const email = "new@example.com"
  const session = { sessionId: "opaque", user: { id: "new", email } }
  const responseSequence = [
    Response.json({ statusCode: 400, code: "weak_password" }, { status: 400 }),
    new Response(null, { status: 204 }),
    new Response(null, { status: 204 }),
    Response.json(session),
  ]
  const requests: Array<{ method: string; path: string; body: unknown }> = []
  vi.stubGlobal("fetch", async (request: Request) => {
    requests.push({
      method: request.method,
      path: new URL(request.url).pathname,
      body: await request.json(),
    })
    const response = responseSequence.shift()
    if (!response) throw new Error("Unexpected request")
    return response
  })
  const { signal } = new AbortController()

  await expect(requestSignupCode(email, "weak", signal).catch(signupErrorCode)).resolves.toBe(
    "weak_password",
  )
  await expect(requestSignupCode(email, "strong-password", signal)).resolves.toBeUndefined()
  await expect(resendSignupCode(email, signal)).resolves.toBeUndefined()
  await expect(verifySignupCode(email, "01234567", signal)).resolves.toEqual(session)
  expect(requests).toEqual([
    { method: "POST", path: "/auth/register", body: { email, password: "weak" } },
    { method: "POST", path: "/auth/register", body: { email, password: "strong-password" } },
    { method: "POST", path: "/auth/register/resend", body: { email } },
    { method: "POST", path: "/auth/register/verify", body: { email, code: "01234567" } },
  ])
})
