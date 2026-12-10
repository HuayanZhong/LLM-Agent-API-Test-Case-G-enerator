# AGENTS.md

本仓库的 AI 协作入口。规则正文不在这里重复，统一指向：

Codex 和其他编码代理在修改源码前必须读取下列注释和文档同步规则。即使从仓库根执行命令，处理 workspace 包前也须主动读取该包的 `AGENTS.md` 与 `CLAUDE.md`。交付前检查公共 API 契约、关键分支、外部调用与失败路径的注释，并同步受影响的文档。

- 项目说明、命令与架构约束：[CLAUDE.md](CLAUDE.md)
- 代码注释规则：[.claude/rules/code-comments.md](.claude/rules/code-comments.md)
- 文档同步规则：[.claude/rules/doc-sync.md](.claude/rules/doc-sync.md)
- Codex 项目设置在 [`.codex/`](.codex)，桌面快捷操作见[开发与联调](doc/development.md#启动浏览器和-bff)。
- OpenSpec 工作流：[规格索引](openspec/README.md)。通用技能是 `/openspec`，具体技能在 `.agents/skills/openspec-*`，升级后比对 `.claude/skills/` 同步副本。Claude Code 支持 `/opsx`。
- MCP 配置：`.mcp.json`（chrome-devtools 固定版本；Storybook 端点在 dev 时按需临时加入）
- CI 与自动化：`.github/workflows/` 按职责拆分，共用 `.github/actions/setup`；不接 AI PR 审查（第三方中转在 CI 不可用，改用 Ruleset 的 Copilot review）；依赖更新由 Renovate 提 PR，见 [README.md](README.md)
- 应用与共享包入口：[系统现状](doc/architecture/current.md)、[包级文档](README.md#包级文档)。BFF 负责认证和会话，领域逻辑属于 backend。
- 环境变量：[.env.example](.env.example) 声明变量名和默认值，根脚本的加载顺序与 Turbo 转发见[开发与联调](doc/development.md#环境变量)。应用启动时由 `@workspace/config` 校验。
- 编辑器：`.vscode/extensions.json` 推荐 `oxc.oxc-vscode`，`.vscode/settings.json` 配置默认格式化器与 `ui.shadcn.com` schema 信任域
- 每个 workspace 包有 `README.md`、`CLAUDE.md` 与 `AGENTS.md`。具体入口见[包级文档索引](README.md#包级文档)。
- 包内技能：`packages/ui/.claude/skills/`（shadcn、migrate-radix-to-base）、`apps/backend/.claude/skills/` 与 `apps/bff/.claude/skills/`（Nest 官方 `@nestjs/skills`）；只在对应子树会话加载，与包级 `CLAUDE.md` 冲突时以包级为准。
- Storybook 与 MCP：`packages/ui`（6006，启动后手动打开），端点为 `http://127.0.0.1:6006/mcp`，仅 dev 时可用；见 [packages/ui/CLAUDE.md](packages/ui/CLAUDE.md)
- 类型检查：`pnpm check-types`（Turbo）；profile 与约束见 [packages/typescript-config/CLAUDE.md](packages/typescript-config/CLAUDE.md)，共享类型包边界见 [packages/types/CLAUDE.md](packages/types/CLAUDE.md)
- 测试：`pnpm test`（Turbo，行覆盖率 ≥ 95%）、`pnpm test:watch`；profile 与测试文件约定见 [packages/vitest-config/CLAUDE.md](packages/vitest-config/CLAUDE.md)
- 版本与发布：Changesets 固定组统一十一个包版本；功能 PR 带 `pnpm changeset`，合并 main 后机器人开 Version Packages PR；根版本由 `scripts/sync-version.mjs` 同步，见 [CLAUDE.md](CLAUDE.md)
- Lint 与格式化：`pnpm lint` / `pnpm format`（Turbo，十一个包并行）；根配置是 `.oxlintrc.json` / `.oxfmtrc.json`，根文件用 `pnpm format:root`（含 `.mcp.json`、`skills-lock.json`、`.github`、`renovate.json`、`knip.jsonc`），规则见 [CLAUDE.md](CLAUDE.md)
- 依赖与死代码：`pnpm sherif`（依赖一致性）与 `pnpm knip`（死依赖 / 死引用，配置在 `knip.jsonc`）都进 `quality` workflow；`knip:fix` / `sherif:fix` 只在本地人工确认后使用
- 构建：`pnpm build`（Turbo，四个 app；desktop 复制前端静态导出）
- 提交前 hook：`pre-commit` 只对暂存文件跑 `oxlint --fix` / `oxfmt`，`commit-msg` 校验 conventional 提交信息；全量检查仍由 CI 负责，跳过用 `git commit --no-verify`，见 [CLAUDE.md](CLAUDE.md)
- 文档入口：[文档索引](doc/README.md)、[文档写法与示例](doc/writing.md)。

修改规则时改上面三处，不要在多份文件里各写一套。
