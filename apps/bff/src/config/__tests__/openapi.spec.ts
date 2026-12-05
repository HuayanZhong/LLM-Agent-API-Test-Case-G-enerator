import { readFileSync } from "node:fs"
import { Test } from "@nestjs/testing"
import { describe, expect, it } from "vitest"
import { AppModule } from "../../app.module.ts"
import { BFF_CONFIG, type BffEnv } from "../config.ts"
import { createOpenApiDocument } from "../openapi.ts"

const TEST_CONFIG: BffEnv = {
  BFF_PORT: 4000,
  SUPABASE_URL: "https://example.supabase.co",
  SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
  BFF_INTERNAL_TOKEN: "t".repeat(32),
  BACKEND_URL: "http://127.0.0.1:5000",
}

interface SchemaLike {
  properties?: Record<string, unknown>
  required?: string[]
}

interface ContentLike {
  schema?: SchemaLike
}

interface OperationLike {
  requestBody?: { content?: Record<string, ContentLike> }
  responses?: Record<string, { content?: Record<string, ContentLike> }>
  security?: Record<string, string[]>[]
}

interface DocumentLike {
  info: { version: string }
  paths: Record<string, Record<string, OperationLike>>
  components?: { securitySchemes?: Record<string, unknown> }
}

describe("OpenAPI document", () => {
  it("覆盖认证端点、请求体、响应与 security scheme", async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(BFF_CONFIG)
      .useValue(TEST_CONFIG)
      .compile()

    const app = moduleRef.createNestApplication()
    await app.init()
    const document = createOpenApiDocument(app) as unknown as DocumentLike
    await app.close()

    const pkg = JSON.parse(
      readFileSync(new URL("../../../package.json", import.meta.url), "utf8"),
    ) as {
      version: string
    }
    expect(document.info.version).toBe(pkg.version)
    const snapshot = JSON.parse(
      readFileSync(new URL("../../../openapi.json", import.meta.url), "utf8"),
    )
    // 对比出口实际序列化出的文档，避免接口注解修改后漏更新已提交的快照。
    expect(JSON.parse(JSON.stringify(document))).toEqual(snapshot)

    expect(Object.keys(document.paths).sort()).toEqual([
      "/auth/login",
      "/auth/logout",
      "/auth/register",
      "/auth/register/resend",
      "/auth/register/verify",
      "/auth/session",
      "/health",
    ])

    const loginBody =
      document.paths["/auth/login"]?.post?.requestBody?.content?.["application/json"]
    expect(loginBody?.schema?.properties).toHaveProperty("email")
    expect(loginBody?.schema?.properties).toHaveProperty("password")
    expect(loginBody?.schema?.required).toEqual(expect.arrayContaining(["email", "password"]))

    const loginOk =
      document.paths["/auth/login"]?.post?.responses?.["200"]?.content?.["application/json"]
    expect(loginOk?.schema?.properties).toHaveProperty("sessionId")
    expect(loginOk?.schema?.properties).toHaveProperty("user")

    const signup = document.paths["/auth/register"]?.post
    const resend = document.paths["/auth/register/resend"]?.post
    const verify = document.paths["/auth/register/verify"]?.post
    for (const operation of [signup, resend, verify]) {
      expect(Object.keys(operation?.responses ?? {})).toEqual(
        expect.arrayContaining(["400", "403", "429", "502", "503"]),
      )
      expect(
        operation?.responses?.["403"]?.content?.["application/json"]?.schema?.properties,
      ).toHaveProperty("code")
      expect(
        operation?.responses?.["400"]?.content?.["application/json"]?.schema?.properties,
      ).toHaveProperty("fields")
      expect(
        operation?.responses?.["500"]?.content?.["application/json"]?.schema?.required,
      ).toContain("requestId")
    }
    expect(signup?.responses?.["204"]).toBeDefined()
    expect(signup?.responses?.["204"]?.content).toBeUndefined()
    expect(
      signup?.responses?.["409"]?.content?.["application/json"]?.schema?.properties,
    ).toHaveProperty("code")
    expect(resend?.responses?.["204"]).toBeDefined()
    const verificationRequest = verify?.requestBody?.content?.["application/json"]?.schema
    expect(verificationRequest?.required).toEqual(["email", "code"])
    expect(verificationRequest?.properties?.code).toMatchObject({ pattern: "^\\d{8}$" })
    expect(verify?.responses?.["200"]?.content?.["application/json"]?.schema).toEqual(
      loginOk?.schema,
    )

    expect(document.paths["/auth/session"]?.get?.security).toContainEqual({ "session-id": [] })
    expect(document.paths["/auth/logout"]?.post?.responses?.["204"]).toBeDefined()
    expect(document.paths["/health"]?.get?.responses?.["200"]).toBeDefined()
    expect(document.components?.securitySchemes?.["session-id"]).toBeDefined()
  })
})
