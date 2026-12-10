# AGENTS.md

`apps/bff` 是桌面端与浏览器的接入层，负责认证和会话。端口、认证端点及调试步骤见本包 README。

- 本包说明：[README.md](README.md)
- 本包 AI 规则：[CLAUDE.md](CLAUDE.md)
- 包内技能：`.claude/skills/`（Nest 官方 `@nestjs/skills`，升级用 `pnpm dlx @nestjs/skills add --dir apps/bff/.claude/skills`）；与包级规则冲突时以 [CLAUDE.md](CLAUDE.md) 为准
- 本地服务：[../backend/AGENTS.md](../backend/AGENTS.md)
- HTTP 契约：[openapi.json](openapi.json)
- 根规则：[../../AGENTS.md](../../AGENTS.md)、[../../CLAUDE.md](../../CLAUDE.md)
- 项目工作流：[OpenSpec 索引](../../openspec/README.md)

边界：BFF 只做会话与聚合（SSE 待后续变更），领域逻辑在 `apps/backend`。
