import { Body, Controller, Get, Logger, Post, Res } from "@nestjs/common"
import type { INestApplication } from "@nestjs/common"
import type { ServerResponse } from "node:http"
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { createHttpTestApp } from "./create-http-test-app.js"

/** 与 @workspace/types 的 HttpErrorBody 同形；BFF↔backend 契约落地前先留测试本地。 */
type ErrorResponse = {
  statusCode: number
  code: string
  message: string | string[]
  requestId: string
  fields?: { path: string; code: string }[]
}

const bodySchema = {
  "~standard": {
    version: 1 as const,
    vendor: "backend-test",
    validate(value: unknown) {
      if (
        typeof value === "object" &&
        value !== null &&
        typeof (value as { name?: unknown }).name === "string"
      ) {
        return { value }
      }
      return {
        issues: [
          { message: "name required", path: ["name"] },
          // 覆盖公开路径过滤：带空格的路径不能原样回显。
          { message: "unsafe path", path: ["bad path"] },
        ],
      }
    },
  },
}

let receivedBodies: unknown[] = []

@Controller("test-boundary")
class BoundaryController {
  @Post("validated")
  validated(@Body({ schema: bodySchema }) body: unknown) {
    receivedBodies.push(body)
    return { ok: true }
  }

  @Get("unknown-error")
  unknownError(): never {
    throw new Error("fixture-secret")
  }

  @Get("pending-error")
  pendingError(@Res() response: ServerResponse): void {
    response.writeHead(200)
    response.write("pending")
    throw new Error("after-headers")
  }
}

let app: INestApplication
let baseUrl: string
let accessLog: ReturnType<typeof vi.spyOn>
let errorLog: ReturnType<typeof vi.spyOn>

beforeAll(async () => {
  ;({ app, baseUrl } = await createHttpTestApp([BoundaryController], 5055))
  accessLog = vi.spyOn(Logger.prototype, "log").mockImplementation(() => undefined)
  errorLog = vi.spyOn(Logger.prototype, "error").mockImplementation(() => undefined)
})

beforeEach(() => {
  receivedBodies = []
})

afterAll(async () => {
  await app.close()
  accessLog.mockRestore()
  errorLog.mockRestore()
})

describe("backend HTTP 错误边界", () => {
  it("未匹配路由返回统一 404", async () => {
    const response = await fetch(`${baseUrl}/missing-route`)
    const body = (await response.json()) as ErrorResponse

    expect(response.status).toBe(404)
    expect(body).toMatchObject({ statusCode: 404, code: "http_404" })
    expect(body.requestId).toBe(response.headers.get("x-request-id"))
    await vi.waitFor(() => {
      expect(accessLog).toHaveBeenCalledWith(
        "request completed",
        expect.objectContaining({
          requestId: body.requestId,
          method: "GET",
          statusCode: 404,
          durationMs: expect.any(Number),
        }),
      )
    })
  })

  it("未知异常返回 500 且不泄漏内部 message", async () => {
    const response = await fetch(`${baseUrl}/test-boundary/unknown-error`)
    const body = (await response.json()) as ErrorResponse
    const requestId = response.headers.get("x-request-id")

    expect(response.status).toBe(500)
    expect(body).toMatchObject({
      statusCode: 500,
      code: "internal_error",
      message: "服务暂时不可用",
    })
    expect(JSON.stringify(body)).not.toContain("fixture-secret")
    expect(errorLog).toHaveBeenCalledWith(
      "请求处理失败",
      expect.objectContaining({
        requestId,
        statusCode: 500,
        code: "internal_error",
        exception: "Error",
      }),
    )
    expect(JSON.stringify(errorLog.mock.calls)).not.toContain("fixture-secret")
  })

  it("已发送响应头后不再改写响应", async () => {
    const response = await fetch(`${baseUrl}/test-boundary/pending-error`)
    const requestId = response.headers.get("x-request-id")

    expect(response.status).toBe(200)
    expect(await response.text()).toBe("pending")
    await vi.waitFor(() => {
      expect(errorLog).toHaveBeenCalledWith(
        "请求处理失败",
        expect.objectContaining({
          requestId,
          statusCode: 500,
          code: "response_already_sent",
          exception: "Error",
        }),
      )
    })
  })

  it("校验失败返回字段错误且不执行路由", async () => {
    const response = await fetch(`${baseUrl}/test-boundary/validated`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: 42, password: "Secret-123" }),
    })
    const body = (await response.json()) as ErrorResponse

    expect(response.status).toBe(400)
    expect(body.code).toBe("validation_failed")
    expect(body.fields).toEqual([{ path: "name", code: "invalid_value" }])
    expect(body.message).toEqual(["name: 字段值无效", "请求参数有误"])
    expect(receivedBodies).toHaveLength(0)
    expect(JSON.stringify(accessLog.mock.calls)).not.toContain("Secret-123")
  })

  it("校验通过后执行路由", async () => {
    const response = await fetch(`${baseUrl}/test-boundary/validated`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: "ok" }),
    })

    expect(response.status).toBe(201)
    expect(await response.json()).toEqual({ ok: true })
    expect(receivedBodies).toEqual([{ name: "ok" }])
  })

  it("提供 OpenAPI 文档与 Swagger UI", async () => {
    const json = await fetch(`${baseUrl}/docs-json`)
    expect(json.status).toBe(200)
    const document = (await json.json()) as {
      paths?: Record<string, unknown>
      servers?: { url?: string }[]
    }
    expect(document.paths?.["/health"]).toBeDefined()
    const health = document.paths?.["/health"] as {
      get?: {
        responses?: Record<string, { content?: Record<string, { schema?: unknown }> }>
      }
    }
    expect(health.get?.responses?.["200"]?.content?.["application/json"]?.schema).toMatchObject({
      type: "object",
      required: ["status", "service"],
    })
    expect(document.servers?.[0]?.url).toBe("http://127.0.0.1:5055")

    const ui = await fetch(`${baseUrl}/docs`)
    expect(ui.status).toBe(200)
    expect(await ui.text()).toContain("swagger-ui")
  })
})
