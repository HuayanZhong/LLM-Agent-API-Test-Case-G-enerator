---
"bff": minor
---

新增 BFF 认证端点：`POST /auth/login`、`GET /auth/session`、`POST /auth/logout`。渲染进程通过 `x-session-id` 头携带不透明会话 id，会话临近到期时用 refresh token 续期；入参改用 `zod` + Nest 12 的 `StandardSchemaValidationPipe` 校验，CORS 只放行开发态与打包态两个 Origin。
