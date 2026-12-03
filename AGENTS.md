# AGENTS.md

本仓库的 AI 协作入口。规则正文不在这里重复，统一指向：

Codex 和其他编码代理在修改源码前必须读取下列注释和文档同步规则。进入 workspace 包时须读取该包的 `CLAUDE.md`。交付前检查公共 API 契约、关键分支、外部调用与失败路径的注释，并同步受影响的文档。

- 项目说明、命令与架构约束：[CLAUDE.md](CLAUDE.md)
- 代码注释规则：[.claude/rules/code-comments.md](.claude/rules/code-comments.md)
- 文档同步规则：[.claude/rules/doc-sync.md](.claude/rules/doc-sync.md)
- OpenSpec 工作流：`openspec/`，技能在 `.agents/skills/openspec-*`；`.claude/skills/` 是同步副本，升级 OpenSpec 后比对两处；命令 `/openspec-propose` 等，快捷入口 `/opsx`
- MCP 配置：`.mcp.json`（chrome-devtools 固定版本；Storybook 端点在 dev 时按需临时加入）
- CI 与自动化：`.github/workflows/` 按职责拆分，共用 `.github/actions/setup`；不接 AI PR 审查（第三方中转在 CI 不可用，改用 Ruleset 的 Copilot review）；`renovate.json` 周末运行、不自动合并；见 [CLAUDE.md](CLAUDE.md)
- 应用骨架：`apps/frontend`（3000，Next.js 静态导出，`src/`；`/` 跳转 `/login/`，`/login/` 接入 BFF，`/workspace/` 支持会话恢复和退出，`/register/` 支持邮箱验证码注册，中英双语）、`apps/desktop`（Electron Forge 8 桌面壳，开发态加载 3000、生产态 `app://`，Windows 下 WCO 透明标题栏）、`apps/bff`（`BFF_PORT`，默认 4000；config/ types/ modules/{health,auth} 分层，Supabase Auth 端点 `login` / `session` / `logout`，`x-session-id` 会话、两源 CORS 与 `/docs` Swagger 文档）、`apps/backend`（`BACKEND_PORT`，默认 5000）；共享 UI 在 `packages/ui`（`@workspace/ui`），界面文案与语言配置在 `packages/i18n`（`@workspace/i18n`），跨应用类型契约在 `packages/types`（`@workspace/types`），env 解析与校验在 `packages/config`（`@workspace/config`），ky 请求基础设施在 `packages/request`（`@workspace/request`），共享 tsconfig 在 `packages/typescript-config`，共享 Vitest 配置在 `packages/vitest-config`，见 [CLAUDE.md](CLAUDE.md)
- 环境变量：根 `.env.example` 是唯一声明入口；`dev` / `test` / `test:watch` 经 Node 加载 `.env` + `.env.development`，`build` 加载 `.env` + `.env.production`，前端 `NEXT_PUBLIC_*` 放 `apps/frontend/.env.development` / `.env.production`，变量必须写进 `turbo.json` 对应任务的 `env`；BFF 认证需要 `SUPABASE_URL`、`SUPABASE_PUBLISHABLE_KEY`、`BFF_INTERNAL_TOKEN`、`BACKEND_URL`；校验在应用启动时由 `@workspace/config` 完成，见 [CLAUDE.md](CLAUDE.md)
- 编辑器：`.vscode/extensions.json` 推荐 `oxc.oxc-vscode`，`.vscode/settings.json` 配置默认格式化器与 `ui.shadcn.com` schema 信任域
- 包级入口：`apps/frontend`、`apps/desktop`、`apps/bff`、`apps/backend`、`packages/ui`、`packages/i18n`、`packages/types`、`packages/config`、`packages/request`、`packages/typescript-config`、`packages/vitest-config` 各有一份 `README.md` / `CLAUDE.md` / `AGENTS.md`；进入包内先读该包 `CLAUDE.md`
- Storybook 与 MCP：`packages/ui`（6006），端点为 `http://127.0.0.1:6006/mcp`，仅 dev 时可用；见 [packages/ui/CLAUDE.md](packages/ui/CLAUDE.md)
- 类型检查：`pnpm check-types`（Turbo）；profile 与约束见 [packages/typescript-config/CLAUDE.md](packages/typescript-config/CLAUDE.md)，共享类型包边界见 [packages/types/CLAUDE.md](packages/types/CLAUDE.md)
- 测试：`pnpm test`（Turbo，行覆盖率 ≥ 95%）、`pnpm test:watch`；profile 与测试文件约定见 [packages/vitest-config/CLAUDE.md](packages/vitest-config/CLAUDE.md)
- 版本与发布：Changesets 固定组统一十一个包版本；功能 PR 带 `pnpm changeset`，合并 main 后机器人开 Version Packages PR；根版本由 `scripts/sync-version.mjs` 同步，见 [CLAUDE.md](CLAUDE.md)
- Lint 与格式化：`pnpm lint` / `pnpm format`（Turbo，十一个包并行）；根配置是 `.oxlintrc.json` / `.oxfmtrc.json`，根文件用 `pnpm format:root`（含 `.mcp.json`、`skills-lock.json`、`.github`、`renovate.json`、`knip.jsonc`），规则见 [CLAUDE.md](CLAUDE.md)
- 依赖与死代码：`pnpm sherif`（依赖一致性）与 `pnpm knip`（死依赖 / 死引用，配置在 `knip.jsonc`）都进 `quality` workflow；`knip:fix` / `sherif:fix` 只在本地人工确认后使用
- 构建：`pnpm build`（Turbo，四个 app；desktop 复制前端静态导出）
- 提交前 hook：`pre-commit` 只对暂存文件跑 `oxlint --fix` / `oxfmt`，`commit-msg` 校验 conventional 提交信息；全量检查仍由 CI 负责，跳过用 `git commit --no-verify`，见 [CLAUDE.md](CLAUDE.md)
- 设计文档索引：[doc/README.md](doc/README.md)

修改规则时改上面三处，不要在多份文件里各写一套。
