import { describe, expect, it } from "vitest"
import { SESSION_HEADER } from "../headers.ts"
import { ALLOWED_ORIGINS, corsOptions } from "../cors.ts"

describe("corsOptions", () => {
  it("只放行两个桌面端来源", () => {
    expect(ALLOWED_ORIGINS).toEqual(["http://localhost:3000", "app://bundle"])
    expect(corsOptions.origin).toEqual(ALLOWED_ORIGINS)
  })

  it("允许认证所需的请求头", () => {
    expect(corsOptions.allowedHeaders).toContain(SESSION_HEADER)
    expect(corsOptions.allowedHeaders).toContain("content-type")
  })

  it("不启用凭据模式", () => {
    expect(corsOptions.credentials).toBe(false)
  })
})
