---
"bff": minor
---

新增 OpenAPI 文档：`GET /docs` 提供 Swagger UI、`GET /docs-json` 提供 OpenAPI 3.0。文档 schema 直接由登录 Zod schema 与 `AuthSession` / `HealthResponse` 的标准 schema 生成，不引入 DTO 类；`x-session-id` 以 apiKey security scheme 记录。
