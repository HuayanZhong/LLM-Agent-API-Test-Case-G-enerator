import { describe, expect, it } from "vitest"
import { EnvError } from "@workspace/config"
import { loadConfig } from "../config.ts"

const VALID_ENV = {
  SUPABASE_URL: "https://example.supabase.co",
  SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
  BFF_INTERNAL_TOKEN: "t".repeat(32),
}

/** 捕获同步抛出的错误，避免在测试里用 try/catch + 条件式 expect。 */
function captureError(action: () => unknown): unknown {
  try {
    action()
  } catch (error) {
    return error
  }
  throw new Error("Expected action to throw")
}

describe("loadConfig", () => {
  it("合法必填项下端口、BACKEND_URL 与上游超时使用默认值", () => {
    expect(loadConfig(VALID_ENV)).toEqual({
      BFF_PORT: 4000,
      BACKEND_URL: "http://127.0.0.1:5000",
      BFF_UPSTREAM_TIMEOUT_MS: 10000,
      ...VALID_ENV,
    })
  })

  it("合法端口 coercion 为 number", () => {
    expect(loadConfig({ ...VALID_ENV, BFF_PORT: "4100" }).BFF_PORT).toBe(4100)
  })

  it("非法端口抛 EnvError 并带应用标签", () => {
    expect(() => loadConfig({ ...VALID_ENV, BFF_PORT: "abc" })).toThrow(EnvError)
    expect(() => loadConfig({ ...VALID_ENV, BFF_PORT: "abc" })).toThrow("Invalid environment (bff)")
  })

  it("缺失必填项时中止启动并指出字段", () => {
    const error = captureError(() => loadConfig({}))

    expect(error).toBeInstanceOf(EnvError)
    expect((error as EnvError).issues.map((issue) => issue.path)).toEqual(
      expect.arrayContaining(["SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY", "BFF_INTERNAL_TOKEN"]),
    )
  })

  it("非法 Supabase URL 被拒绝", () => {
    expect(() => loadConfig({ ...VALID_ENV, SUPABASE_URL: "not-a-url" })).toThrow(EnvError)
  })

  it("过短的内部调用凭证被拒绝", () => {
    expect(() => loadConfig({ ...VALID_ENV, BFF_INTERNAL_TOKEN: "short" })).toThrow(EnvError)
  })

  it("BACKEND_URL 可覆盖默认值", () => {
    expect(loadConfig({ ...VALID_ENV, BACKEND_URL: "http://127.0.0.1:5100" }).BACKEND_URL).toBe(
      "http://127.0.0.1:5100",
    )
  })

  it("上游超时可覆盖默认值，非法值被拒绝", () => {
    expect(
      loadConfig({ ...VALID_ENV, BFF_UPSTREAM_TIMEOUT_MS: "2500" }).BFF_UPSTREAM_TIMEOUT_MS,
    ).toBe(2500)
    expect(() => loadConfig({ ...VALID_ENV, BFF_UPSTREAM_TIMEOUT_MS: "abc" })).toThrow(EnvError)
  })
})
