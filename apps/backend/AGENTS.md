# AGENTS.md

`apps/backend` 是本地领域服务（NestJS 12 + ESM），监听 5000，现有 `GET /health`、`/docs` 与 `/docs-json`，模块目录在 `src/modules/`。

- 本包说明：[README.md](README.md)
- 本包 AI 规则：[CLAUDE.md](CLAUDE.md)
- BFF：[../bff/AGENTS.md](../bff/AGENTS.md)
- Lint / 格式化：`pnpm --filter backend lint` / `format`；根配置 `.oxlintrc.json` / `.oxfmtrc.json`
- 包内技能：`.claude/skills/`（Nest 官方 `@nestjs/skills`），升级用 `pnpm dlx @nestjs/skills add --dir apps/backend/.claude/skills`；与包级规则冲突时以 [CLAUDE.md](CLAUDE.md) 为准
- 根规则：[../../AGENTS.md](../../AGENTS.md)、[../../CLAUDE.md](../../CLAUDE.md)
- 项目工作流：[OpenSpec 索引](../../openspec/README.md)

边界：只诊断与复验，不改被测代码；报告是唯一交付物。
