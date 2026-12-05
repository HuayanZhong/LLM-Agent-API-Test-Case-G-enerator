import { describe, expect, it } from "vitest"
import type { ExecutionContext } from "@nestjs/common"
import { Reflector } from "@nestjs/core"
import { resolveRequestSession, SessionGuard } from "../guards/session.guard.ts"
import { SessionStore, SESSION_IDLE_TTL_MS } from "../providers/session.store.ts"
import { SESSION_HEADER } from "../../../config/headers.ts"
import { PublicHttpError } from "../../../common/exceptions/public-http-error.exception.ts"
import type { CreateSessionInput } from "../types/auth.types.ts"

const START = 1_700_000_000_000

const INPUT: CreateSessionInput = {
  user: { id: "user-1", email: "user@example.com" },
  accessToken: "access",
  refreshToken: "refresh",
  expiresAt: START + 60 * 60 * 1000,
}

interface FakeRequest {
  headers: Record<string, string | string[] | undefined>
  session?: unknown
}

function createContext(request: FakeRequest): ExecutionContext {
  return {
    getHandler: () => createContext,
    getClass: () => SessionGuard,
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext
}

function setup() {
  const clock = { now: START }
  const sessions = new SessionStore(() => clock.now)
  return { clock, sessions, guard: new SessionGuard(sessions, new Reflector()) }
}

/** 捕获同步抛出的错误，避免在测试里用 try/catch + 条件式 expect。 */
function captureError(action: () => unknown): PublicHttpError {
  try {
    action()
  } catch (error) {
    return error as PublicHttpError
  }
  throw new Error("Expected action to throw")
}

describe("SessionGuard", () => {
  it("缺头时拒绝并统一文案", () => {
    const error = captureError(() => setup().guard.canActivate(createContext({ headers: {} })))

    expect(error.body).toMatchObject({ statusCode: 401, code: "session_invalid" })
    expect(error.message).toBe("会话已失效")
  })

  it("未知 id 时拒绝", () => {
    const error = captureError(() =>
      setup().guard.canActivate(createContext({ headers: { [SESSION_HEADER]: "missing" } })),
    )

    expect(error.body).toMatchObject({ statusCode: 401, code: "session_invalid" })
    expect(error.message).toBe("会话已失效")
  })

  it("空闲超时后拒绝", () => {
    const { clock, sessions, guard } = setup()
    const id = sessions.create(INPUT)
    const request: FakeRequest = { headers: { [SESSION_HEADER]: id } }

    clock.now = START + SESSION_IDLE_TTL_MS + 1

    const error = captureError(() => guard.canActivate(createContext(request)))

    expect(error.body).toMatchObject({ statusCode: 401, code: "session_invalid" })
    expect(error.message).toBe("会话已失效")
  })

  it("重复请求头取第一个值", () => {
    const { sessions, guard } = setup()
    const id = sessions.create(INPUT)
    const request: FakeRequest = { headers: { [SESSION_HEADER]: [id, "other"] } }

    expect(guard.canActivate(createContext(request))).toBe(true)
    expect(request.session).toMatchObject({ sessionId: id })
  })

  it("命中时把 id 与会话挂到 request", () => {
    const { sessions, guard } = setup()
    const id = sessions.create(INPUT)
    const request: FakeRequest = { headers: { [SESSION_HEADER]: id } }

    expect(guard.canActivate(createContext(request))).toBe(true)
    expect(request.session).toMatchObject({
      sessionId: id,
      session: { user: INPUT.user, accessToken: "access" },
    })
  })
})

describe("resolveRequestSession", () => {
  it("返回 guard 挂载的会话", () => {
    const value = { sessionId: "id", session: { user: INPUT.user } }
    const context = createContext({ headers: {}, session: value })

    expect(resolveRequestSession(context)).toEqual(value)
  })

  it("guard 未挂载时拒绝", () => {
    const error = captureError(() => resolveRequestSession(createContext({ headers: {} })))

    expect(error.body).toMatchObject({ statusCode: 401, code: "session_invalid" })
    expect(error.message).toBe("会话已失效")
  })
})
