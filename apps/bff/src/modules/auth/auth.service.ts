import { Inject, Injectable } from "@nestjs/common"
import type { Session, SupabaseClient, User } from "@supabase/supabase-js"
import { BFF_CONFIG, type BffEnv } from "../../config/config.ts"
import { SUPABASE_CLIENT } from "./infrastructure/supabase-client.ts"
import type { AuthTokens } from "../../types/auth.types.ts"

type AuthPayload = {
  user: User | null
  session: Session | null
}

/**
 * Supabase 的 signOut 只能登出客户端内存里的当前会话，多会话时无法按 token 定位；
 * 这里直接调 Auth REST 端点，access token 是唯一输入。
 */
async function revokeSupabaseSession(
  config: Pick<BffEnv, "SUPABASE_URL" | "SUPABASE_PUBLISHABLE_KEY">,
  accessToken: string,
  fetchImpl: typeof fetch = fetch,
): Promise<void> {
  const response = await fetchImpl(`${config.SUPABASE_URL}/auth/v1/logout`, {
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
    @Inject(SUPABASE_CLIENT) private readonly client: SupabaseClient,
    @Inject(BFF_CONFIG) private readonly config: BffEnv,
  ) {}

  async signIn(email: string, password: string): Promise<AuthTokens> {
    const { data, error } = await this.client.auth.signInWithPassword({ email, password })
    if (error) {
      throw error
    }
    return toTokens(data, email)
  }

  async refresh(refreshToken: string): Promise<AuthTokens> {
    const { data, error } = await this.client.auth.refreshSession({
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
