import { envIntString, envString, envUrlString, parseEnv, z } from "@workspace/config"

const bffEnvSchema = z.object({
  BFF_PORT: envIntString().default(4000),
  SUPABASE_URL: envUrlString(),
  SUPABASE_PUBLISHABLE_KEY: envString(),
  // 与 backend 共享的内部调用凭证，留足长度避免被误写成占位串。
  BFF_INTERNAL_TOKEN: envString().min(32),
  BACKEND_URL: envUrlString().default("http://127.0.0.1:5000"),
})

export type BffEnv = z.infer<typeof bffEnvSchema>

/** 注入 token 用 Symbol，避免与字符串 token 撞名；模块与测试都通过它取配置。 */
export const BFF_CONFIG = Symbol("BFF_CONFIG")

/**
 * 启动前解析环境变量；非法值抛 EnvError 并中止进程。
 * env 可注入，测试直接传对象覆盖成功与失败路径。
 */
export function loadConfig(env: Record<string, unknown> = process.env): BffEnv {
  return parseEnv(bffEnvSchema, env, { label: "bff" })
}
