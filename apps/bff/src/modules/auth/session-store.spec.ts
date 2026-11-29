import { describe, expect, it } from "vitest"
import { SessionStore, SESSION_IDLE_TTL_MS } from "./session-store.js"
import type { CreateSessionInput } from "../../types/auth.types.js"

const START = 1_700_000_000_000

const INPUT: CreateSessionInput = {
  user: { id: "user-1", email: "user@example.com" },
  accessToken: "access",
  refreshToken: "refresh",
  expiresAt: START + 60 * 60 * 1000,
}

function createStore(clock: { now: number }) {
  return new SessionStore(() => clock.now)
}

describe("SessionStore", () => {
  it("每次创建都生成唯一且足够长的会话 id", () => {
    const store = createStore({ now: START })
    const first = store.create(INPUT)
    const second = store.create(INPUT)

    expect(first).not.toBe(second)
    expect(first).toHaveLength(43)
    expect(store.size).toBe(2)
  })

  it("命中时返回会话并刷新 lastSeenAt", () => {
    const clock = { now: START }
    const store = createStore(clock)
    const id = store.create(INPUT)

    clock.now = START + 60 * 1000
    const session = store.get(id)

    expect(session?.user.id).toBe("user-1")
    expect(session?.lastSeenAt).toBe(START + 60 * 1000)
  })

  it("超过空闲时限后淘汰会话", () => {
    const clock = { now: START }
    const store = createStore(clock)
    const id = store.create(INPUT)

    clock.now = START + SESSION_IDLE_TTL_MS + 1

    expect(store.get(id)).toBeUndefined()
    expect(store.size).toBe(0)
  })

  it("未知 id 返回 undefined", () => {
    const store = createStore({ now: START })

    expect(store.get("missing")).toBeUndefined()
  })

  it("删除幂等", () => {
    const store = createStore({ now: START })
    const id = store.create(INPUT)

    store.remove(id)
    store.remove(id)

    expect(store.get(id)).toBeUndefined()
    expect(store.size).toBe(0)
  })
})
