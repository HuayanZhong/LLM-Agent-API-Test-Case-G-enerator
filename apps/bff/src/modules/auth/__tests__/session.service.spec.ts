import { Logger } from "@nestjs/common"
import { AuthApiError } from "@supabase/supabase-js"
import { describe, expect, it, vi } from "vitest"
import { SessionService } from "../services/session.service.ts"
import { SessionStore, SESSION_IDLE_TTL_MS } from "../providers/session.store.ts"
import type { AuthService } from "../services/auth.service.ts"
import type { AuthTokens, CreateSessionInput } from "../types/auth.types.ts"

const START = 1_700_000_000_000

const TOKENS: AuthTokens = {
  user: { id: "user-1", email: "user@example.com" },
  accessToken: "access",
  refreshToken: "refresh",
  expiresAt: START + 60 * 60 * 1000,
}

type RefreshFn = (refreshToken: string) => Promise<AuthTokens>
type SignOutFn = (accessToken: string) => Promise<void>

function setup() {
  const clock = { now: START }
  const now = () => clock.now
  const sessions = new SessionStore(now)
  const refresh = vi.fn<RefreshFn>()
  const signOut = vi.fn<SignOutFn>()
  const service = new SessionService({ refresh, signOut } as unknown as AuthService, sessions, now)
  return { service, sessions, refresh, signOut, clock }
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
async function captureError(action: () => Promise<unknown>): Promise<{ getStatus(): number }> {
  try {
    await action()
  } catch (error) {
    return error as { getStatus(): number }
  }
  throw new Error("Expected action to throw")
}

describe("SessionService", () => {
  it("建立会话后返回不透明 id 并保存凭证", () => {
    const { service, sessions, clock } = setup()

    const result = service.createSession(TOKENS)

    expect(result.user).toEqual(TOKENS.user)
    expect(result.sessionId).toHaveLength(43)
    expect(sessions.get(result.sessionId)?.accessToken).toBe("access")
    expect(sessions.get(result.sessionId)?.createdAt).toBe(clock.now)
  })

  it("未临近到期时不刷新", async () => {
    const { service, sessions, refresh, clock } = setup()
    const id = sessions.create(createInput(clock.now + 60 * 60 * 1000))

    const result = await service.getSession({ sessionId: id, session: sessions.get(id)! })

    expect(refresh).not.toHaveBeenCalled()
    expect(result).toEqual({ sessionId: id, user: TOKENS.user })
  })

  it("剩余有效期恰好等于刷新提前量时刷新", async () => {
    const { service, sessions, refresh, clock } = setup()
    const id = sessions.create(createInput(clock.now + 60 * 1000))
    refresh.mockResolvedValue({ ...TOKENS, accessToken: "access-boundary" })

    const result = await service.getSession({ sessionId: id, session: sessions.get(id)! })

    expect(refresh).toHaveBeenCalledTimes(1)
    expect(result.sessionId).toBe(id)
    expect(sessions.get(id)?.accessToken).toBe("access-boundary")
  })

  it("剩余有效期多出 1 毫秒时不刷新", async () => {
    const { service, sessions, refresh, clock } = setup()
    const id = sessions.create(createInput(clock.now + 60 * 1000 + 1))

    await service.getSession({ sessionId: id, session: sessions.get(id)! })

    expect(refresh).not.toHaveBeenCalled()
  })

  it("临近到期时刷新并保留会话 id", async () => {
    const { service, sessions, refresh, clock } = setup()
    const id = sessions.create(createInput(clock.now + 30 * 1000))
    refresh.mockResolvedValue({ ...TOKENS, accessToken: "access-2", refreshToken: "refresh-2" })

    const result = await service.getSession({ sessionId: id, session: sessions.get(id)! })

    expect(refresh).toHaveBeenCalledWith("refresh")
    expect(result.sessionId).toBe(id)
    expect(sessions.get(id)?.accessToken).toBe("access-2")
  })

  it("同一会话合并并发续期", async () => {
    const { service, sessions, refresh, clock } = setup()
    const id = sessions.create(createInput(clock.now + 1000))
    const pending = deferRefresh()
    refresh.mockReturnValue(pending.promise)
    const context = { sessionId: id, session: sessions.get(id)! }

    const requests = [service.getSession(context), service.getSession(context)]
    expect(refresh.mock.calls).toEqual([["refresh"]])
    pending.resolve({ ...TOKENS, accessToken: "new-access" })

    await expect(Promise.all(requests)).resolves.toEqual([
      { sessionId: id, user: TOKENS.user },
      { sessionId: id, user: TOKENS.user },
    ])
    expect(sessions.get(id)?.accessToken).toBe("new-access")
  })

  it("续期失败删除会话并返回 401", async () => {
    const { service, sessions, refresh, clock } = setup()
    const id = sessions.create(createInput(clock.now + 30 * 1000))
    refresh.mockRejectedValue(new AuthApiError("Token not found", 400, "refresh_token_not_found"))

    const error = await captureError(() =>
      service.getSession({ sessionId: id, session: sessions.get(id)! }),
    )

    expect(error.getStatus()).toBe(401)
    expect(sessions.get(id)).toBeUndefined()
  })

  it("续期返回其他用户身份时拒绝会话", async () => {
    const { service, sessions, refresh, clock } = setup()
    const id = sessions.create(createInput(clock.now))
    refresh.mockResolvedValue({ ...TOKENS, user: { ...TOKENS.user, id: "unexpected" } })

    const error = await captureError(() =>
      service.getSession({ sessionId: id, session: sessions.get(id)! }),
    )

    expect(error.getStatus()).toBe(401)
    expect(sessions.get(id)).toBeUndefined()
  })

  it("退出先完成时，迟到的续期返回 401，且不能恢复本地会话", async () => {
    const { service, sessions, refresh, signOut, clock } = setup()
    const id = sessions.create(createInput(clock.now))
    const pending = deferRefresh()
    refresh.mockReturnValue(pending.promise)
    const outcome = captureError(() =>
      service.getSession({ sessionId: id, session: sessions.get(id)! }),
    )

    await service.logout(id)
    pending.resolve(TOKENS)

    expect((await outcome).getStatus()).toBe(401)
    expect(signOut).toHaveBeenCalledExactlyOnceWith(TOKENS.accessToken)
    expect(sessions.get(id)).toBeUndefined()
  })

  it("续期期间超过空闲时限，迟到的查询返回 401", async () => {
    const { service, sessions, refresh, clock } = setup()
    const id = sessions.create(createInput(clock.now))
    const pending = deferRefresh()
    refresh.mockReturnValue(pending.promise)
    const outcome = captureError(() =>
      service.getSession({ sessionId: id, session: sessions.get(id)! }),
    )

    // 续期等待期间时钟跨过空闲 TTL：写回成功后读取仍会判定超时并删除。
    clock.now = START + SESSION_IDLE_TTL_MS + 1
    pending.resolve({ ...TOKENS, expiresAt: clock.now + 60 * 60 * 1000 })

    expect((await outcome).getStatus()).toBe(401)
    expect(sessions.get(id)).toBeUndefined()
  })

  it("退出删除本地会话并吊销上游", async () => {
    const { service, sessions, signOut, clock } = setup()
    const id = sessions.create(createInput(clock.now + 60 * 60 * 1000))
    signOut.mockResolvedValue(undefined)

    await service.logout(id)

    expect(sessions.get(id)).toBeUndefined()
    expect(signOut).toHaveBeenCalledWith("access")
  })

  it("未知 id、缺头与重复退出都静默成功", async () => {
    const { service, sessions, signOut, clock } = setup()
    const id = sessions.create(createInput(clock.now + 60 * 60 * 1000))
    signOut.mockResolvedValue(undefined)

    await service.logout("missing")
    await service.logout(undefined)
    await service.logout(id)
    await service.logout(id)

    expect(signOut).toHaveBeenCalledTimes(1)
  })

  it("上游吊销失败仍删除本地会话", async () => {
    const warn = vi.spyOn(Logger.prototype, "warn").mockImplementation(() => undefined)
    try {
      const { service, sessions, signOut, clock } = setup()
      const id = sessions.create(createInput(clock.now + 60 * 60 * 1000))
      signOut.mockRejectedValue(new Error("upstream down"))

      await expect(service.logout(id)).resolves.toBeUndefined()
      expect(sessions.get(id)).toBeUndefined()
    } finally {
      warn.mockRestore()
    }
  })
})
