import { Inject, Injectable } from "@nestjs/common"
import type { Session, User } from "@supabase/supabase-js"
import { fetchWithTimeout } from "../../../common/utils/fetch-with-timeout.ts"
import { BFF_CONFIG, type BffEnv } from "../../../config/config.ts"
import {
  duplicateSignup,
  toHttpException,
  toOtpException,
  toRegisterException,
  toSignupSendException,
  upstreamBadPayload,
} from "../mappers/auth-error.mapper.ts"
import { SESSION_CLOCK, type SessionClock } from "../providers/session-clock.ts"
import {
  SUPABASE_CLIENT_FACTORY,
  type SupabaseClientFactory,
  type SupabaseConfig,
} from "../providers/supabase-client.factory.ts"
import type { AuthTokens } from "../types/auth.types.ts"

type AuthPayload = {
  user: User | null
  session: Session | null
}

/**
 * Supabase 的 signOut 只能登出客户端内存里的当前会话，多会话时无法按 token 定位；
 * 直接向 Auth REST 端点传入当前 token，并显式限制为当前会话，避免退出其他设备。
 */
async function revokeSupabaseSession(
  config: SupabaseConfig,
  accessToken: string,
  fetchImpl: typeof fetch = fetch,
): Promise<void> {
  const response = await fetchWithTimeout(config.BFF_UPSTREAM_TIMEOUT_MS, fetchImpl)(
    `${config.SUPABASE_URL}/auth/v1/logout?scope=local`,
    {
      method: "POST",
      headers: {
        apikey: config.SUPABASE_PUBLISHABLE_KEY,
        Authorization: `Bearer ${accessToken}`,
      },
    },
  )
  if (!response.ok) {
    throw new Error(`Supabase logout failed with status ${response.status}`)
  }
}

function toTokens(payload: AuthPayload, fallbackEmail: string, now: SessionClock): AuthTokens {
  if (!payload.session || !payload.user) {
    throw upstreamBadPayload()
  }

  const { session, user } = payload
  const expiresAt = session.expires_at
    ? session.expires_at * 1000
    : now() + session.expires_in * 1000

  return {
    user: { id: user.id, email: user.email ?? fallbackEmail },
    accessToken: session.access_token,
    refreshToken: session.refresh_token,
    expiresAt,
  }
}

@Injectable()
export class AuthService {
  constructor(
    @Inject(SUPABASE_CLIENT_FACTORY) private readonly createClient: SupabaseClientFactory,
    @Inject(BFF_CONFIG) private readonly config: BffEnv,
    @Inject(SESSION_CLOCK) private readonly now: SessionClock,
  ) {}

  async signIn(email: string, password: string): Promise<AuthTokens> {
    let payload: AuthPayload
    try {
      const { data, error } = await this.createClient().auth.signInWithPassword({ email, password })
      if (error) throw error
      payload = data
    } catch (error) {
      throw toHttpException(error)
    }
    return toTokens(payload, email, this.now)
  }

  /** 发起邮箱密码注册；上游已确认账号以空 identities 伪装成功，统一抛重复注册错误。 */
  async register(email: string, password: string): Promise<void> {
    let duplicate = false
    try {
      const { data, error } = await this.createClient().auth.signUp({ email, password })
      if (error) throw error
      // 邮箱确认开启时 GoTrue 用 identities 为空的混淆用户表示账号已存在。
      duplicate = data?.user?.identities?.length === 0
    } catch (error) {
      throw toRegisterException(error)
    }
    if (duplicate) throw duplicateSignup()
  }

  /** 只重发待确认的注册邮件，避免重复提交密码。 */
  async resendSignupCode(email: string): Promise<void> {
    try {
      const { error } = await this.createClient().auth.resend({ type: "signup", email })
      if (error) throw error
    } catch (error) {
      throw toSignupSendException(error)
    }
  }

  /** 验证注册验证码，并转换 Supabase 返回的会话供 BFF 建立本地会话。 */
  async verifySignupCode(email: string, code: string): Promise<AuthTokens> {
    let payload: AuthPayload
    try {
      const { data, error } = await this.createClient().auth.verifyOtp({
        type: "signup",
        email,
        token: code,
      })
      if (error) throw error
      payload = data
    } catch (error) {
      throw toOtpException(error)
    }
    return toTokens(payload, email, this.now)
  }

  /** 用当前会话的 refresh token 换取新凭证，上游失败时抛映射后的公开错误。 */
  async refresh(refreshToken: string): Promise<AuthTokens> {
    let payload: AuthPayload
    try {
      const { data, error } = await this.createClient().auth.refreshSession({
        refresh_token: refreshToken,
      })
      if (error) throw error
      payload = data
    } catch (error) {
      throw toHttpException(error)
    }
    return toTokens(payload, "", this.now)
  }

  async signOut(accessToken: string): Promise<void> {
    await revokeSupabaseSession(this.config, accessToken)
  }
}
