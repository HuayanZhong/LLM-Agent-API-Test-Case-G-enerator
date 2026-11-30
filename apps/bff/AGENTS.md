# AGENTS.md

`apps/bff` 是独立 BFF（NestJS 12 + ESM），只监听 `127.0.0.1:4000`，提供 `GET /health`、`POST /auth/login`、`GET /auth/session`、`POST /auth/logout`（会话走 `x-session-id` 头），以及 `GET /docs` / `GET /docs-json` 的 OpenAPI 文档。

- 本包说明：[README.md](README.md)
- 本包 AI 规则：[CLAUDE.md](CLAUDE.md)
- 本地服务：[../backend/AGENTS.md](../backend/AGENTS.md)
- Lint / 格式化：`pnpm --filter bff lint` / `format`；根配置 `.oxlintrc.json` / `.oxfmtrc.json`
- 根规则：[../../AGENTS.md](../../AGENTS.md)、[../../CLAUDE.md](../../CLAUDE.md)
- 项目工作流：`openspec/`（OpenSpec 2.0）

边界：BFF 只做会话与聚合（SSE 待后续变更），领域逻辑在 `apps/backend`。
