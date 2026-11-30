import { DocumentBuilder } from "@nestjs/swagger"
import { SESSION_HEADER } from "./http.ts"

/** Swagger UI 的挂载路径；JSON 文档由 `jsonDocumentUrl` 决定，默认 `/docs-json`。 */
export const API_DOCS_PATH = "docs"

/**
 * 文档只描述 BFF 自己的契约：Supabase token 不离开 BFF，
 * 渲染进程看到的唯一凭证是 `x-session-id` 里的不透明会话 id。
 */
export const openApiConfig = new DocumentBuilder()
  .setTitle("BFF API")
  .setDescription(
    "渲染进程与 BFF 之间的认证与会话契约。Supabase token 只存在于 BFF 进程内，" +
      "渲染进程持有不透明会话 id，并通过 `x-session-id` 请求头携带。",
  )
  // changesets 升版本时同步这一行；当前与 apps/bff/package.json 一致。
  .setVersion("0.3.0")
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
