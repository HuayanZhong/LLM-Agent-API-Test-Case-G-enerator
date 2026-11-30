import { Test } from "@nestjs/testing"
import { SwaggerModule } from "@nestjs/swagger"
import { describe, expect, it } from "vitest"
import { AppModule } from "../../app.module.ts"
import { BFF_CONFIG, type BffEnv } from "../config.ts"
import { openApiConfig } from "../openapi.ts"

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
  paths: Record<string, Record<string, OperationLike>>
  components?: { securitySchemes?: Record<string, unknown> }
}

describe("OpenAPI document", () => {
  it("覆盖四个端点、请求体、响应与 security scheme", async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(BFF_CONFIG)
      .useValue(TEST_CONFIG)
      .compile()

    const app = moduleRef.createNestApplication()
    await app.init()
    const document = SwaggerModule.createDocument(app, openApiConfig) as unknown as DocumentLike
    await app.close()

    expect(Object.keys(document.paths).sort()).toEqual([
      "/auth/login",
      "/auth/logout",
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

    expect(document.paths["/auth/session"]?.get?.security).toContainEqual({ "session-id": [] })
    expect(document.paths["/auth/logout"]?.post?.responses?.["204"]).toBeDefined()
    expect(document.paths["/health"]?.get?.responses?.["200"]).toBeDefined()
    expect(document.components?.securitySchemes?.["session-id"]).toBeDefined()
  })
})
