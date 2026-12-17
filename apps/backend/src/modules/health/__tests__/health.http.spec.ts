import { Logger } from "@nestjs/common"
import type { INestApplication } from "@nestjs/common"
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"
import { createHttpTestApp } from "../../../__tests__/create-http-test-app.js"

let app: INestApplication
let baseUrl: string
let accessLog: ReturnType<typeof vi.spyOn>

beforeAll(async () => {
  ;({ app, baseUrl } = await createHttpTestApp())
  accessLog = vi.spyOn(Logger.prototype, "log").mockImplementation(() => undefined)
})

afterAll(async () => {
  await app.close()
  accessLog.mockRestore()
})

describe("backend health 与请求追踪", () => {
  it("health 返回服务名", async () => {
    const response = await fetch(`${baseUrl}/health`)

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ status: "ok", service: "backend" })
  })

  it("复用调用方传入的 X-Request-Id", async () => {
    const response = await fetch(`${baseUrl}/health`, {
      headers: { "x-request-id": "trace-fixture" },
    })

    expect(response.headers.get("x-request-id")).toBe("trace-fixture")
  })

  it("缺失时生成 UUID 并写入访问日志", async () => {
    const response = await fetch(`${baseUrl}/health`)
    const requestId = response.headers.get("x-request-id")

    expect(requestId).toMatch(/^[0-9a-f]{8}-[0-9a-f-]{27}$/i)
    await response.text()
    await vi.waitFor(() => {
      expect(accessLog).toHaveBeenCalledWith(
        "request completed",
        expect.objectContaining({ requestId }),
      )
    })
  })

  it("访问日志记录请求 ID、状态与耗时", async () => {
    const response = await fetch(`${baseUrl}/health`, {
      headers: { "x-request-id": "log-fixture" },
    })
    await response.text()

    await vi.waitFor(() => {
      expect(accessLog).toHaveBeenCalledWith(
        "request completed",
        expect.objectContaining({
          requestId: "log-fixture",
          method: "GET",
          route: "/health",
          statusCode: 200,
          durationMs: expect.any(Number),
        }),
      )
    })
  })
})
