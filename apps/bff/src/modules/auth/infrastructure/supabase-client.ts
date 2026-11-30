import { createClient } from "@supabase/supabase-js"
import type { BffEnv } from "../../../config/config.ts"

/** 注入 token；BFF 只有一个 Supabase 客户端，由模块单例提供。 */
export const SUPABASE_CLIENT = Symbol("SUPABASE_CLIENT")

type SupabaseConfig = Pick<BffEnv, "SUPABASE_URL" | "SUPABASE_PUBLISHABLE_KEY">

/**
 * 会话与刷新全部由 SessionStore / AuthService 显式管理，
 * 客户端不持久化会话、不自动刷新，避免与 BFF 自己的会话生命周期打架。
 */
export function createSupabaseClient(config: SupabaseConfig) {
  return createClient(config.SUPABASE_URL, config.SUPABASE_PUBLISHABLE_KEY, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  })
}
