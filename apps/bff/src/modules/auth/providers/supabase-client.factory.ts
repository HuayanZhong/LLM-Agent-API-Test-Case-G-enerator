import { createClient } from "@supabase/supabase-js"
import type { BffEnv } from "../../../config/config.ts"
import { fetchWithTimeout } from "../../../common/utils/fetch-with-timeout.ts"

/** 注入认证客户端工厂，每次认证操作调用工厂创建独立客户端。 */
export const SUPABASE_CLIENT_FACTORY = Symbol("SUPABASE_CLIENT_FACTORY")

export type SupabaseConfig = Pick<
  BffEnv,
  "SUPABASE_URL" | "SUPABASE_PUBLISHABLE_KEY" | "BFF_UPSTREAM_TIMEOUT_MS"
>

/**
 * SDK 在内存中保留当前会话及共享的刷新结果，每次认证操作必须使用独立客户端。
 * 关闭持久化及自动刷新，由 BFF 显式管理凭证的生命周期。
 */
export function createSupabaseClient(config: SupabaseConfig) {
  return createClient(config.SUPABASE_URL, config.SUPABASE_PUBLISHABLE_KEY, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: { fetch: fetchWithTimeout(config.BFF_UPSTREAM_TIMEOUT_MS) },
  })
}

export type SupabaseClientFactory = () => ReturnType<typeof createSupabaseClient>
