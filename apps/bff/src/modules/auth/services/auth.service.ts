import { Inject, Injectable } from "@nestjs/common"
import type { Session, User } from "@supabase/supabase-js"
import { BFF_CONFIG, type BffEnv } from "../../../config/config.ts"
import {
  SUPABASE_CLIENT_FACTORY,
  type SupabaseClientFactory,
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
  config: Pick<BffEnv, "SUPABASE_URL" | "SUPABASE_PUBLISHABLE_KEY">,
  accessToken: string,
  fetchImpl: typeof fetch = fetch,
): Promise<void> {
  const response = await fetchImpl(`${config.SUPABASE_URL}/auth/v1/logout?scope=local`, {
    method: "POST",
    headers: {
      apikey: config.SUPABASE_PUBLISHABLE_KEY,
      Authorization: `Bearer ${accessToken}`,
    },
  })
  if (!response.ok) {
    throw new Error(`Supabase logout failed with status ${response.status}`)
  }
}

function toTokens(payload: AuthPayload, fallbackEmail = ""): AuthTokens {
  if (!payload.session || !payload.user) {
    throw new Error("Supabase did not return a session")
  }

  const { session, user } = payload
  const expiresAt = session.expires_at
    ? session.expires_at * 1000
    : Date.now() + session.expires_in * 1000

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
  ) {}

  async signIn(email: string, password: string): Promise<AuthTokens> {
    const { data, error } = await this.createClient().auth.signInWithPassword({ email, password })
    if (error) {
      throw error
    }
    return toTokens(data, email)
  }

  /** 发起邮箱密码注册；返回 true 表示上游把已确认账号伪装成了成功。 */
  async register(email: string, password: string): Promise<boolean> {
    const { data, error } = await this.createClient().auth.signUp({ email, password })
    if (error) throw error
    // 邮箱确认开启时 GoTrue 用 identities 为空的混淆用户表示账号已存在。
    return data?.user?.identities?.length === 0
  }

  /** 只重发待确认的注册邮件，避免重复提交密码。 */
  async resendSignupCode(email: string): Promise<void> {
    const { error } = await this.createClient().auth.resend({ type: "signup", email })
    if (error) throw error
  }

  /** 验证注册验证码，并转换 Supabase 返回的会话供 BFF 建立本地会话。 */
  async verifySignupCode(email: string, code: string): Promise<AuthTokens> {
    const { data, error } = await this.createClient().auth.verifyOtp({
      type: "signup",
      email,
      token: code,
    })
    if (error) throw error
    return toTokens(data, email)
  }

  /** 用当前会话的 refresh token 换取新凭证，上游失败时交由会话调用方处理。 */
  async refresh(refreshToken: string): Promise<AuthTokens> {
    const { data, error } = await this.createClient().auth.refreshSession({
      refresh_token: refreshToken,
    })
    if (error) {
      throw error
    }
    return toTokens(data)
  }

  async signOut(accessToken: string): Promise<void> {
    await revokeSupabaseSession(this.config, accessToken)
  }
}
