import { Inject, Injectable, Logger } from "@nestjs/common"
import type { AuthSession } from "@workspace/types"
import { invalidSession } from "../mappers/auth-error.mapper.ts"
import { authUserSchema } from "../dtos/auth-session.schema.ts"
import { SESSION_CLOCK, type SessionClock } from "../providers/session-clock.ts"
import { REFRESH_SKEW_MS, SessionStore } from "../providers/session.store.ts"
import { AuthService } from "./auth.service.ts"
import type { AuthTokens, RequestSession, StoredSession } from "../types/auth.types.ts"

/** 会话生命周期编排：建立、读取、续期合并与退出。controller 只负责 HTTP 映射。 */
@Injectable()
export class SessionService {
  private readonly logger = new Logger(SessionService.name)
  private readonly refreshes = new Map<string, Promise<void>>()

  constructor(
    private readonly auth: AuthService,
    private readonly sessions: SessionStore,
    @Inject(SESSION_CLOCK) private readonly now: SessionClock,
  ) {}

  createSession(tokens: AuthTokens): AuthSession {
    // 在写入会话前验证公开用户数据，避免序列化失败后留下未交付的会话。
    const user = authUserSchema.parse(tokens.user)
    const sessionId = this.sessions.create({ ...tokens, user })
    return { sessionId, user }
  }

  async getSession({ sessionId, session }: RequestSession): Promise<AuthSession> {
    // 续期判断与 SessionStore 共用时钟，测试可精确卡到 skew 边界。
    if (session.expiresAt - this.now() <= REFRESH_SKEW_MS) {
      await this.refreshOnce(sessionId, session)
      // 续期等待期间可能已退出，迟到的查询不得继续报告有效会话。
      if (!this.sessions.get(sessionId)) throw invalidSession()
    }
    return { sessionId, user: session.user }
  }

  /** 先删本地再尽力吊销上游；未知 id、缺头和重复退出都按幂等成功处理。 */
  async logout(sessionId?: string): Promise<void> {
    if (!sessionId?.trim()) {
      return
    }
    const session = this.sessions.get(sessionId)
    if (!session) {
      return
    }
    this.sessions.remove(sessionId)
    try {
      await this.auth.signOut(session.accessToken)
    } catch {
      this.logger.warn("登出时吊销上游会话失败，本地会话已删除")
    }
  }

  /** 合并同一会话的并发续期，避免重复使用正在轮换的 refresh token。 */
  private refreshOnce(sessionId: string, session: StoredSession): Promise<void> {
    const pending = this.refreshes.get(sessionId)
    if (pending) return pending

    const refresh = this.refresh(sessionId, session).finally(() => this.refreshes.delete(sessionId))
    this.refreshes.set(sessionId, refresh)
    return refresh
  }

  /**
   * 规格要求“续期失败即 401”，因此这里不区分上游是网络错误还是 refresh token 失效：
   * 会话已被删除，继续用旧 id 也没有意义，统一让渲染进程重新登录。
   */
  private async refresh(sessionId: string, session: StoredSession): Promise<void> {
    try {
      const tokens = await this.auth.refresh(session.refreshToken)
      // 上游返回错误身份或会话等待期间被删除时，禁止写回任何新凭证。
      if (tokens.user.id === session.user.id && this.sessions.update(sessionId, tokens)) return
    } catch {
      // 与失效凭证共用下方的回收路径，避免残留无法续期的会话。
    }
    this.sessions.remove(sessionId)
    throw invalidSession()
  }
}
