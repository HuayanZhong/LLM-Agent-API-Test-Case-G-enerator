# AGENTS.md

`apps/frontend` 是 Next.js 16 前端骨架，开发态监听 3000，构建为静态导出（`out/`）后由 `apps/desktop` 托管；UI 组件在 `packages/ui`，界面文案与语言配置在 `packages/i18n`。

- 本包说明：[README.md](README.md)
- 本包 AI 规则：[CLAUDE.md](CLAUDE.md)
- 组件分层：`src/providers`（全局 Provider）、`src/components/layout`（窗口 chrome：标题栏）、`src/components/controls`（切换控件）；认证在 `src/features/auth/{api,components,hooks,lib}`，详见 [CLAUDE.md](CLAUDE.md)
- 共享 UI 包：[../../packages/ui/AGENTS.md](../../packages/ui/AGENTS.md)
- 共享文案包：[../../packages/i18n/AGENTS.md](../../packages/i18n/AGENTS.md)
- Lint / 格式化：`pnpm --filter frontend lint` / `format`；根配置 `.oxlintrc.json` / `.oxfmtrc.json`
- 根规则：[../../AGENTS.md](../../AGENTS.md)、[../../CLAUDE.md](../../CLAUDE.md)
- 项目工作流：[OpenSpec 索引](../../openspec/README.md)

下方 `nextjs-agent-rules` 块由 `next dev` 维护，不要编辑。

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
