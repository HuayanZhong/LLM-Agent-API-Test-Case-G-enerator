import { readFileSync } from "node:fs"
import type { INestApplication } from "@nestjs/common"
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger"

/** Swagger UI 的挂载路径；JSON 文档由 jsonDocumentUrl 决定。 */
export const API_DOCS_PATH = "docs"

// src/config 和 dist/config 到包根目录的相对路径一致，两种运行方式共用发布版本。
const { version } = JSON.parse(
  readFileSync(new URL("../../package.json", import.meta.url), "utf8"),
) as { version: string }

/** 生成运行时文档；server 地址取实际监听端口，避免 BACKEND_PORT 覆盖后 Swagger 仍指向 5000。 */
export function createOpenApiDocument(app: INestApplication, backendPort: number) {
  const openApiConfig = new DocumentBuilder()
    .setTitle("backend API")
    .setDescription(
      "backend 内部服务的 HTTP 契约，由 BFF 调用，不直接面向浏览器。" +
        "响应头 `X-Request-Id` 用于关联访问日志与错误响应。",
    )
    .setVersion(version)
    .addServer(`http://127.0.0.1:${backendPort}`, "本地 backend")
    .build()
  return SwaggerModule.createDocument(app, openApiConfig)
}
