# AGENTS.md

`packages/ui` 是共享 UI 包（`@workspace/ui`），只发源码，由 Next 转译。

- 本包说明：[README.md](README.md)
- 本包 AI 规则：[CLAUDE.md](CLAUDE.md)
- Storybook：`pnpm --filter @workspace/ui storybook`（6006，启动后手动打开）；MCP 端点 `http://127.0.0.1:6006/mcp` 仅 dev 时可用
- Lint / 格式化：`pnpm --filter @workspace/ui lint` / `format`；根配置 `.oxlintrc.json` / `.oxfmtrc.json`
- 前端应用：[../../apps/frontend/AGENTS.md](../../apps/frontend/AGENTS.md)
- 根规则：[../../AGENTS.md](../../AGENTS.md)、[../../CLAUDE.md](../../CLAUDE.md)
- 项目工作流：[OpenSpec 索引](../../openspec/README.md)

组件只通过 `shadcn add`（在 `apps/frontend` 下执行）写入，不要手工复制。ReactBits 自定义 registry 的条目先落到 `apps/frontend/src/components/`，共享组件再移到本包 `src/components/`。story 放 `stories/`，不要放回 `src/`。
