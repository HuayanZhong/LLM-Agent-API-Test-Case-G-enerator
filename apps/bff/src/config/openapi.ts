import { readFileSync } from "node:fs"
import type { INestApplication } from "@nestjs/common"
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger"
import { SESSION_HEADER } from "./headers.ts"

/** Swagger UI 的挂载路径；JSON 文档由 `jsonDocumentUrl` 决定，默认 `/docs-json`。 */
export const API_DOCS_PATH = "docs"

// src/config 和 dist/config 到包根目录的相对路径一致，两种运行方式共用发布版本。
const { version } = JSON.parse(
  readFileSync(new URL("../../package.json", import.meta.url), "utf8"),
) as { version: string }

/**
 * 文档只描述 BFF 自己的契约：Supabase token 不离开 BFF，
 * 渲染进程看到的唯一凭证是 `x-session-id` 里的不透明会话 id。
 */
const openApiConfig = new DocumentBuilder()
  .setTitle("BFF API")
  .setDescription(
    "渲染进程与 BFF 之间的认证与会话契约。Supabase token 只存在于 BFF 进程内，" +
      "渲染进程持有不透明会话 id，并通过 `x-session-id` 请求头携带。" +
      "BFF 在响应头 `X-Request-Id` 中返回请求追踪标识。",
  )
  .setVersion(version)
  // 导出文件供 Apifox 等工具导入时，需要一个可直接发起请求的 Base URL。
  .addServer("http://127.0.0.1:4000", "本地 BFF（默认端口）")
  .addApiKey(
    {
      type: "apiKey",
      in: "header",
      name: SESSION_HEADER,
      description: "登录返回的不透明会话 id；不是 Supabase access token。",
    },
    "session-id",
  )
  .build()

/** 生成运行时与仓库快照共用的 OpenAPI 契约，无需监听 HTTP。 */
export function createOpenApiDocument(app: INestApplication) {
  return SwaggerModule.createDocument(app, openApiConfig)
}
