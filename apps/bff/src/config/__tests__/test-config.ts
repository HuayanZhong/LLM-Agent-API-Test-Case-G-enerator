import type { BffEnv } from "../config.ts"

/** 测试共用的合法 BFF 配置；避免每个 spec 各写一份，新增字段只改这里。 */
export const TEST_CONFIG: BffEnv = {
  BFF_PORT: 4000,
  SUPABASE_URL: "https://example.supabase.co",
  SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
  BFF_INTERNAL_TOKEN: "t".repeat(32),
  BACKEND_URL: "http://127.0.0.1:5000",
  BFF_UPSTREAM_TIMEOUT_MS: 10000,
}
