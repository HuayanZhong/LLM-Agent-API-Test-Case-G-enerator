import { Inject, Injectable } from "@nestjs/common"
import { randomBytes } from "node:crypto"
import type { AuthTokens, CreateSessionInput, StoredSession } from "../types/auth.types.ts"
import { SESSION_CLOCK, type SessionClock } from "./session-clock.ts"

/** 空闲超时：超过该时长未访问的会话直接淘汰，避免内存里堆积废弃会话。 */
export const SESSION_IDLE_TTL_MS = 24 * 60 * 60 * 1000

/** 续期提前量：剩余有效期不足该值时立刻刷新，避免请求途中恰好过期。 */
export const REFRESH_SKEW_MS = 60 * 1000

/**
 * 进程内会话表：渲染进程只拿到不透明会话 id，Supabase token 留在这里。
 * 不持久化，BFF 重启即失效；这正是当前桌面端约定的会话生命周期。
 */
@Injectable()
export class SessionStore {
  private readonly sessions = new Map<string, StoredSession>()
  private readonly now: SessionClock

  constructor(@Inject(SESSION_CLOCK) now: SessionClock) {
    this.now = now
  }

  create(input: CreateSessionInput, at: number = this.now()): string {
    // 32 字节随机数的 base64url 形式，避免可猜测的递增 id。
    const id = randomBytes(32).toString("base64url")
    this.sessions.set(id, { ...input, createdAt: at, lastSeenAt: at })
    return id
  }

  get(id: string, at: number = this.now()): StoredSession | undefined {
    const session = this.sessions.get(id)
    if (!session) {
      return undefined
    }
    if (at - session.lastSeenAt > SESSION_IDLE_TTL_MS) {
      this.sessions.delete(id)
      return undefined
    }
    session.lastSeenAt = at
    return session
  }

  /**
   * 续期只换 token 三件套：会话 id、用户与创建时间都不变，
   * 否则前端持有的 id 会在刷新后失效、审计时间也会被抹掉。
   */
  update(
    id: string,
    tokens: Pick<AuthTokens, "accessToken" | "refreshToken" | "expiresAt">,
  ): boolean {
    const session = this.sessions.get(id)
    if (!session) {
      return false
    }
    session.accessToken = tokens.accessToken
    session.refreshToken = tokens.refreshToken
    session.expiresAt = tokens.expiresAt
    return true
  }

  remove(id: string): void {
    this.sessions.delete(id)
  }

  get size(): number {
    return this.sessions.size
  }
}
