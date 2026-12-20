# AGENTS.md

本仓库的 AI 协作入口与项目级规则，Claude Code 与 Codex 共用这一份正文；同目录 `CLAUDE.md` 只有 `@AGENTS.md` 一行，靠 import 引入本文件。包级规则在各自的 `AGENTS.md`，包级 `CLAUDE.md` 同样只做导入。

## 仓库现状

查当前可运行的功能和进程边界见[系统现状](doc/architecture/current.md)。讨论后续业务先看[目标架构](doc/architecture/target.md)的两张总图。已采纳的取舍见[架构决策](doc/architecture/decisions/)，行为约定见[规格索引](openspec/README.md)。[历史资料](doc/archive/README.md)只用于追溯当时的讨论。

## 常用命令

安装、启动、检查和发布命令见[开发与联调](doc/development.md)。

- 工作区命令：`pnpm --filter <workspace-name> <script>`。
- `turbo.json` 与根 `package.json` 暴露 `dev`（`persistent: true`、`cache: false`、`env: ["BACKEND_PORT", "BFF_PORT", "ELECTRON_RENDERER_URL", "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY", "BFF_INTERNAL_TOKEN", "BACKEND_URL", "BFF_UPSTREAM_TIMEOUT_MS"]`）、`build`（`dependsOn: ["^build"]`，产物 `.next/**`、`dist/**`、`out/**`，同样声明 BFF 认证与上游超时变量及 `NEXT_PUBLIC_BFF_URL`）、`desktop#build`（`dependsOn: ["frontend#build"]`、产物 `renderer/**`）、`check-types`（`dependsOn: ["^check-types"]`；`frontend#check-types` 额外声明 `NEXT_PUBLIC_BFF_URL`、先跑 `next typegen`、暂不缓存）、`test`（`outputs: ["coverage/**"]`，同样声明 BFF 认证与上游超时变量）、`test:watch`（persistent、不缓存）、`lint` / `format` 与其 fix 任务；fix 任务 `cache: false`。`globalDependencies` 只有 `.nvmrc`、`.env*` 与 `apps/frontend/.env*`；Oxlint / Oxfmt / `.editorconfig` 通过 `$TURBO_ROOT$` 进入 `lint` / `format` 的任务 `inputs`，改它们不会误伤 build / test 缓存。根配置文件由 `//#format:root` 根任务单独检查。
- 依赖版本统一放 `pnpm-workspace.yaml` 的 `catalogs`：`tooling`（Turbo、TypeScript、OpenSpec、shadcn、Oxlint、Oxfmt）、`frontend`（Next、React、Tailwind 与 UI 依赖）、`desktop`（Electron、Forge、`@electron/fuses`、Node 24 类型）、`backend`（NestJS、`@supabase/supabase-js` 与 `@nestjs/swagger`）、`shared`（ky 等跨端运行时依赖）。包内用 `catalog:<name>` 引用。
- 传递依赖的安全版本覆盖记录在 `pnpm-workspace.yaml` 的 `overrides`，上游更新后复核并移除。复现 Security 工作流的依赖审计用 `pnpm audit --audit-level=high`。
- `pnpm-workspace.yaml` 的 `engineStrict: true` 会让 Node/pnpm 版本不符时直接失败，而不是只发警告；`nodeLinker: hoisted` 是 Electron Forge 8 的硬性要求，pnpm 12 只从该文件读取，不能写回 `.npmrc`。
- 四个 app 都定义了 `dev`；根 `pnpm dev` 通过 Turbo 并行启动 frontend（3000）、bff（`BFF_PORT`，默认 4000）、backend（`BACKEND_PORT`，默认 5000）与 desktop（Electron 加载 3000）。`dev` / `test` / `test:watch` 先用 Node 依次加载 `.env` 与 `.env.development`，`build` 加载 `.env` 与 `.env.production`，再由 Turbo 按 strict 模式把声明的变量传给任务。
- 前端组件安装：在仓库根执行 `pnpm dlx shadcn@latest add <component> -c apps/frontend`；UI 组件写入 `packages/ui`，不要手动放到 `apps/frontend`。
- Storybook：`pnpm --filter @workspace/ui storybook`（6006；Storybook 11 默认不自动打开浏览器，启动后手动访问）、`pnpm --filter @workspace/ui test:storybook`（浏览器组件测试，首次前执行 `pnpm exec playwright install chromium`）；MCP 端点 `http://127.0.0.1:6006/mcp` 仅 dev 运行时可用，工具集含 docs / stories / review / test-run（`run-story-tests`）。
- 测试框架是 Vitest 5。根 `pnpm test` 运行各包的测试任务，行覆盖率门槛 95%；`@workspace/ui` 另有 `test:storybook`，在 Playwright Chromium 中把 stories 当组件测试跑，不并入根任务，由 Test 工作流的独立 `storybook` job 执行。文件约定、共享配置及覆盖率产物见 [Vitest 配置包](packages/vitest-config/README.md)。
- Lint 与格式化是 Oxc：根 `.oxlintrc.json` / `.oxfmtrc.json` 是唯一配置，十一个包各提供 `lint` / `format` 脚本，根 `pnpm lint` / `pnpm format` 经 Turbo 一次跑完；单包用 `pnpm --filter <pkg> lint` / `format`。根配置文件由 `pnpm format:root` 检查：`package.json`、`pnpm-workspace.yaml`、`turbo.json`、两个 Oxc 配置、`.mcp.json`、`skills-lock.json`、`.github/`、`renovate.json`、`knip.jsonc`。
- 依赖与死代码：`pnpm sherif` 校验依赖版本、依赖类型与 workspace 协议一致性；`pnpm knip` 检查未使用 / 未声明依赖、死文件与死导出，配置在根 `knip.jsonc`。两者都进 `quality` workflow；`knip:fix` / `sherif:fix` 只在本地人工确认后使用，不要自动运行。CLI-only 依赖（`@fission-ai/openspec`）与技能资产（各 agent 目录 `.agents/**` / `.claude/**`，配置写成 `**/.claude/**`）在配置里显式豁免并注明原因。
- 桌面壳：`apps/desktop`（Forge 8 + Electron 45）。`pnpm --filter desktop dev` 加载 3000；`package` / `make` 先生成 `renderer` 再打包；`make` 产出 `out/make/zip/win32/x64/`。Electron 二进制按需下载，网络不可直连 GitHub 时用 `ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/`。

**版本口径**：启动环境最低 Node.js >= 26.13.1、pnpm >= 12.18.0，以 `package.json` 的 `engines` 为准。项目执行时由根 `devEngines.runtime` 下载并固定使用 Node.js 26.15.1，CI 的 `.nvmrc` 与其保持一致；包管理器由 `packageManager` / `devEngines.packageManager` 固定为 pnpm 12.30.1。运行项目脚本或 Node 工具使用 `pnpm` / `pnpm exec`，不要依赖系统 `node` 的版本，也不要为本项目切换全局默认环境。升级 Node 时同时修改 `.nvmrc` 和 `devEngines.runtime.version`。

**提交前 hook**：`pnpm install` 经 `prepare` 安装 husky（`core.hooksPath` = `.husky/_`）。`pre-commit` 跑 `lint-staged`，只对暂存文件执行 `oxlint --fix` 与 `oxfmt`，并覆盖根配置、`.github/`、`renovate.json`，不处理 Markdown；`commit-msg` 跑 `commitlint`，校验 conventional 的 `type(scope): subject`，scope 不设白名单。hook 只做本地提前检查：全量 `lint` / `format` / `check-types` / `test` 仍由 CI 的 `quality` 与 `test` workflow 判定。临时跳过用 `git commit --no-verify`。

## 版本管理

- 十一个 workspace 包通过 Changesets 的 `fixed` 组共用同一个版本；配置在 `.changeset/config.json`，`privatePackages: { version: true, tag: false }`，不发布 npm、不打 tag。
- 日常流程：功能 PR 里执行 `pnpm changeset` 并提交 `.changeset/*.md`；合并到 `main` 后 `release` workflow 开/更新 Version Packages PR；再合并该 PR 版本才生效。
- 根 `package.json` 由 `scripts/sync-version.mjs` 同步。十一个包版本不一致时脚本会失败。版本命令在版本同步后重新生成 BFF OpenAPI 快照。
- `apps/desktop` 的版本决定 Electron Forge 的 ZIP / exe 版本，发交付物前确认版本 PR 已合并。
- 不要让开发者手改各包 `version` 或手写 CHANGELOG。CHANGELOG 由 `.changeset/changelog.mjs` 生成：链接解析走 `@changesets/changelog-github`，行格式收敛成「摘要 + 一个 PR/提交引用」；分节标题的图标（💥 / ✨ / 🩹）由 `scripts/format-changelog.mjs` 在 `changeset version` 之后补齐，因为 Changesets 把标题写死在 `apply-release-plan` 里，生成器改不了。
- `changesets/action` 用 `## x.y.z` 精确匹配版本标题来抓 Version Packages PR 正文，不要给版本标题加日期或前缀；分节标题带图标不影响匹配（它只按 `major|minor|patch` 关键字判断级别）。
- 该生成器在 `changeset version` 时调用 GitHub API，必须提供 `GITHUB_TOKEN`：CI 由 `release.yml` 注入；本地执行 `pnpm changeset:version` 前先导出，或写进已被忽略的 `.env`（生成器会读）。缺 token 时版本命令直接失败，不是退化成短哈希。不要关闭 changelog，否则 `changesets/action` 会因找不到文件而失败。
- Changeset 只用标准 frontmatter 和 Markdown 摘要；`pnpm check:changesets` 在 Quality 与 Release 运行 Action 之前校验这一仓库约定，拒绝 `_` 元数据，见[提交和发布](doc/development.md#提交和发布)。

**环境变量**见 [.env.example](.env.example) 和[开发与联调](doc/development.md#环境变量)。新增变量时，核对消费应用的启动校验和 `turbo.json` 对应任务的转发。Next 的 `NEXT_PUBLIC_*` 可由 Turbo 的框架推断识别。

## OpenSpec 工作流

本项目用 OpenSpec 2.x 做规格驱动开发。新功能或行为变更先提案、再实现、最后归档。审查当前行为时，用 [OpenSpec 索引](openspec/README.md) 对照主规格基线、活跃变更和验收记录。

- 技能：通用入口 `/openspec`，以及 `/openspec-explore`、`/openspec-propose <change>`、`/openspec-apply-change`、`/openspec-update-change`、`/openspec-archive-change`、`/openspec-sync-specs`。技能在 `.agents/skills/`，`.claude/skills/` 是同步副本；升级 OpenSpec 后比对两处。
- 快捷入口：`/opsx <explore|propose|apply|update|sync|archive>`，按第一个参数转发到上述技能。
- CLI：`pnpm exec openspec list`、`show`、`validate --all`、`status`、`archive`。
- 变更目录：`openspec/changes/<change>/`，含 proposal、specs、design、tasks；归档后进入 `changes/archive/`。
- 不要跳过 propose 直接写代码；人工确认计划后再 apply；归档前先 validate。
- `opsx` 是 OpenSpec 1.x 的旧命令前缀；2.0 使用 `/openspec-*`，技能描述里仍接受 “opsx propose” 这类说法。

## AI 协作配置

- `.mcp.json`：项目级 chrome-devtools MCP，固定 `chrome-devtools-mcp@1.13.0`，通过 `pnpm dlx` 启动。Storybook 的 `http://127.0.0.1:6006/mcp` 只在 dev 时可用，不写进常驻配置，需要时在本地 MCP 设置里临时加入。
- `.claude/commands/opsx.md`：`/opsx` 快捷入口。
- `.codex/`：Codex 项目设置和桌面开发快捷操作，使用方式见[开发与联调](doc/development.md#启动浏览器和-bff)。
- `.github/copilot-instructions.md`：Copilot review 的项目红线、注释与测试约定。
- 不配置项目级 `.claude/settings.json`，权限沿用默认模式与全局设置。
- `.claude/rules/` 的两个规则带 `paths:` 前置元数据，路径清单以规则文件为准。两份规则通过本文件供各工具共用。编辑 `turbo.json` 等未命中路径过滤的文件时，仍按本文件「文档同步」节处理。
- `shadcn` 与 `migrate-radix-to-base` 两个 skill 下沉在 `packages/ui/.claude/skills/`，只在 `packages/ui` 子树会话按需加载，根会话不可见；二者已从 `skills-lock.json` 与 `.agents/skills/` 移除。升级流程：`pnpm exec skills add shadcn-ui/ui`（重装到 `.agents/skills/`）→ 手动把新版目录搬到 `packages/ui/.claude/skills/` → `pnpm exec skills remove <skill>` 清掉 `.agents` 副本与锁条目。
- Nest 官方技能（`@nestjs/skills@0.1.4`）下沉在 `apps/backend/.claude/skills/`（`nestjs`、`nestjs-feature`、`nestjs-testing`、`nestjs-data`、`nestjs-production`）与 `apps/bff/.claude/skills/`（同上，无 `nestjs-data`），只在对应 app 子树会话加载。用官方安装器 `pnpm dlx @nestjs/skills add <skill...> --dir apps/<app>/.claude/skills` 安装或更新，`remove` 卸载；每个技能目录内的 `.nestjs-skills` 标记带版本，不要手删。它们不进 `skills-lock.json`。技能是通用配方，与包级 `AGENTS.md` 冲突时以包级为准（例如 BFF 相对 import 用 `.ts` 后缀、校验走 `@Body({ schema })`）。
- `find-skills`（`vercel-labs/skills`）装在 `.agents/skills/` 并在 `.claude/skills/` 保留普通文件副本，用于按需求发现可安装 skill。
- `frontend-design`（`anthropics/skills`）提供视觉层次、间距、排版与动效的设计方法论，与 `shadcn` 的组件用法互补；两处都保留普通文件副本。
- 安装 skill 一律用 `pnpm exec skills add <owner/repo>@<skill> --agent claude-code`（自带官方安装器的包除外，见上面 `@nestjs/skills` 一条）：必须带 `@<skill>`，不带后缀会把整仓 skill 全部装进来；必须带 `--agent claude-code`，默认行为会给 Claude Code 建符号链接，而 Windows `core.symlinks=false` 的干净克隆会把链接退化成文本文件。装完检查 `.agents/skills/` 与 `.claude/skills/` 是否各有一份副本，缺哪边就补。

## CI 与自动化

- `.github/workflows/` 按职责拆成 `quality`、`test`、`build`、`security`、`labeler`、`release`、`renovate`；安装逻辑统一走 `.github/actions/setup/action.yml`（不传 `version`：pnpm/action-setup 先读 `devEngines.packageManager`、再读 `packageManager`，两者都在根 `package.json`；Node 取自 `.nvmrc`；安装用 `--frozen-lockfile`）。
- 所有 action 按 SHA 固定，`permissions` 默认 `contents: read`，checkout 统一 `persist-credentials: false`。仓库内的复合 action 用 `$/` 自仓库语法引用（`uses: $/.github/actions/setup`），不要改回 `./`；zizmor 的 `self-repository` 规则会告警。
- `release.yml` 只响应 `main` 上限定路径的 push，用 `changesets/action@v2.2.0` 开/更新 Version Packages PR；v2 通过 GitHub API 推送提交，因此 checkout 不需要保留凭据，workflow 单独声明 `contents: write` / `pull-requests: write`。没有 `publish` 步骤，`create-github-releases` 与 `push-git-tags` 都关闭。
- 不接 AI PR 审查。`anthropics/claude-code-action` 只认官方 `ANTHROPIC_API_KEY` 或 Bedrock / Vertex，第三方中转在 CI 里不可用；而这类审查只评论、不阻断合并，单人仓库的维护成本高于收益。需要时用仓库 Rulesets 的 Copilot code review（零 secret、零 workflow），`.github/copilot-instructions.md` 供它和手动审查参考。`labeler.yml` 用 `pull_request` 触发、只跑 `actions/labeler`，不 checkout、不执行 PR 代码；`pull_request_target` 在本仓库会 startup_failure。
- `renovate.json` 按 react / nestjs / testing / storybook / electron / tailwindcss / commitlint / vite / changesets / github-actions 分组；major 不直接开 PR，先在 Dependency Dashboard 里等人工审批，patch/minor 照常开 PR；Node 与 pnpm 的升级同样走 Dashboard 审批。GitHub Actions digest 由 `helpers:pinGitHubActionDigests` 固定。Renovate 由 `renovate.yml` 自托管：北京时间每周六 03:00 跑一次，也支持手动触发，使用仓库 secret `RENOVATE_TOKEN`（用 PAT 而非 `GITHUB_TOKEN`，否则它开的 PR 不会触发 CI）。发布等待期与锁文件维护窗口见[提交和发布](doc/development.md#提交和发布)。
- 合并门槛以 GitHub Rulesets 与分支保护设置为准。仓库里的 workflow 定义运行内容与触发方式。
- `.github/` 与 `renovate.json` 由 `pnpm format:root` 检查。

## 仓库结构

```text
apps/frontend/   Next.js 16 + React 19 + Tailwind v4 静态导出前端（3000，src/）
apps/desktop/    Electron Forge 8 桌面壳（开发态加载 3000；生产态 app:// 托管静态导出）
apps/bff/        NestJS 12 BFF（4000，健康检查、登录、注册、会话与 HTTP 契约）
apps/backend/    NestJS 12 本地服务骨架（5000，GET /health、/docs 与 /docs-json；HTTP 边界与 Swagger）
packages/ui/     共享 shadcn 组件、cn() 与 Tailwind 样式（@workspace/ui）
packages/i18n/   中英文案与语言配置（@workspace/i18n）
packages/types/  跨应用只读类型契约（@workspace/types；纯类型、无运行时产物）
packages/config/ 环境变量解析与校验（@workspace/config；运行时工具、无构建）
packages/request/ ky 请求基础设施（@workspace/request；实例工厂 + 浏览器 preset，无构建）
packages/typescript-config/  共享 tsconfig profile（@workspace/typescript-config）
packages/vitest-config/      共享 Vitest profile（@workspace/vitest-config）
.github/         CI 工作流、复合 action、Copilot 指令与协作模板
renovate.json    依赖升级与 GitHub Actions digest 固定
.oxlintrc.json   共享 Oxlint 配置（不用 packages 包化）
.oxfmtrc.json    共享 Oxfmt 配置
doc/             运行现状、设计方向、开发指南与历史资料
```

图件用途、可编辑来源与生成证据见 [设计文档索引](doc/README.md)。

## 包级文档

进入某个包工作时，先读同目录 `AGENTS.md`；包级正文只有这一份，同目录 `CLAUDE.md` 只有 `@AGENTS.md` 一行供 Claude Code 导入。包级文件只写本地事实（命令、端口、目录、坑），全局规则仍以本文件为准。

- `apps/frontend/AGENTS.md`：Next App Router、静态导出约束、shadcn 安装位置、字体与主题，末尾含 Next 托管的 `nextjs-agent-rules` 块。
- `apps/desktop/AGENTS.md`：Electron 主进程/preload、`app://` 协议、安全边界、Forge 打包与 pnpm hoisted 约束。
- `apps/bff/AGENTS.md`：BFF 边界、ESM 导入后缀、`BFF_PORT`（默认 4000）、`config/` / `common/` / `modules/` / `scripts/` 分层、不连库/不带 ORM、Supabase Auth 端点（`x-session-id`、续期、Zod 校验、两源 CORS）。
- `apps/backend/AGENTS.md`：领域服务边界、ESM 导入后缀、`BACKEND_PORT`（默认 5000）、HTTP 边界与 Swagger。
- `packages/ui/AGENTS.md`：源码包、`exports`、`@source`、Storybook 与 MCP、组件只能从 app 目录添加。
- `packages/i18n/AGENTS.md`：中英文案、语言配置与词条一致性检查。
- `packages/types/AGENTS.md`：共享类型准入边界、只允许 `import type`、controller 入参不进包。
- `packages/config/AGENTS.md`：env 解析与工厂语义、app schema 留在各自包、包内不写相对 import。
- `packages/request/AGENTS.md`：单文件自包含、不读环境变量、baseURL 用 ky 的 `prefix` 语义、ky 2 与 1.x 差异注意点。
- `packages/typescript-config/AGENTS.md`：profile 分工、路径选项不能进共享包、Next 跳过自动写入、`types` 必须留在 app。
- `packages/vitest-config/AGENTS.md`：profile 与覆盖率门槛、路径项留在各包、`.ts` 源码加载与 Node 26 前提。

每个包同时有 `README.md`、`AGENTS.md` 与只做导入的 `CLAUDE.md`；三份文件的分工与章节要求见 [.claude/rules/doc-sync.md](.claude/rules/doc-sync.md)。

## 当前实现与后续选型

- Electron 主进程管理窗口和 `app://` 静态资源。浏览器与桌面共用前端和独立 BFF。BFF 对接 Supabase Auth，认证验收见[记录](openspec/README.md#认证验收)。Backend 当前提供内部 HTTP 边界和健康检查。
- 后续工作按[职责分工](doc/architecture/bff.md)展开。页面采集用于补充上下文，批量接口执行由执行器承担。检索提供线索，领域规则结合测试预期和证据作出判定。
- 早期讨论过的智能体框架、业务存储、通信协议及图中的模块划分是设计参考。按具体变更评估实现方式，避免从历史示例推导出固定的目录、表结构或接口路径。

## 文档同步

按实际影响同步 README、协作入口、设计图或 OpenSpec。完整触发条件、各文档的职责及交付检查见 [文档同步规则](.claude/rules/doc-sync.md)。

## 代码注释

遵循 [.claude/rules/code-comments.md](.claude/rules/code-comments.md)：只注释关键决策、边界与外部依赖；每条短句，写「为什么」；默认偏多写关键点，但不要复述代码。跨工具入口即本文件。

## JSON Schema 约定

- 远程 schema 只使用官方文档给出的地址，不要自己拼 CDN 路径：
  - `turbo.json`：`https://turborepo.dev/schema.json`
  - `knip.jsonc`：`https://unpkg.com/knip@6/schema-jsonc.json`（官方按主版本提供，`.json` 配置用 `schema.json`）
  - `renovate.json`：`https://docs.renovatebot.com/renovate-schema.json`
  - `components.json`：`https://ui.shadcn.com/schema.json`
- Oxlint 与 Oxfmt 官方文档只提供本地 schema：`.oxlintrc.json` 用 `./node_modules/oxlint/configuration_schema.json`，`.oxfmtrc.json` 用 `./node_modules/oxfmt/configuration_schema.json`，不要改成远程。
- `$schema` 只服务编辑器补全与校验；工具实际读取的仍是本地配置。离线时远程 schema 不加载，但 lint / format / build 不受影响。
- 项目 `.vscode/settings.json` 已信任 `https://turborepo.dev`、`https://unpkg.com`、`https://docs.renovatebot.com`、`https://ui.shadcn.com`；用户全局 `json.schemaDownload.trustedDomains` 另外覆盖 schemastore / raw / jsDelivr，供其他项目使用。新增域名时两处都要补。
- 升级依赖导致 schema 主版本变化时（例如 knip 7），同步修改 URL；Renovate 的升级 PR 要带上这一行。
- `tsconfig.json` 与 Next/Nest 配置通常不需要 `$schema`，不要为了消警告硬加。

## 架构约束

- 业务架构四层：参与角色与输入 → 智能体处理 → 判定依据 → 结果分流，双出口（报告 / 知识）。能力层是“测试用例生成”这一格的放大视图，不要把它抬成系统中心。
- 系统只诊断与复验，不改代码、不给修复方案；测试报告是唯一交付物，关键节点由人确认。
- 图中的措辞是书面化的（“结果比对与判定”“正常现场记录”）。底层需求仍然包含页面采集、记录正常现场（接口 + 测试数据 + 正常状态）、必要时按记忆重放复现；写论文正文时不要把这些具体点抽象掉。

## 重新生成图

图件源文件、生成产物和再生成命令见[架构图维护](doc/architecture/diagrams/README.md)。修改当前设计时使用该页指向的图源，归档版本保留原貌。

## 入口与索引

- 项目说明、命令与架构约束：本文件前面各节
- 代码注释规则：[.claude/rules/code-comments.md](.claude/rules/code-comments.md)
- 文档同步规则：[.claude/rules/doc-sync.md](.claude/rules/doc-sync.md)
- Codex 项目设置在 [`.codex/`](.codex)，桌面快捷操作见[开发与联调](doc/development.md#启动浏览器和-bff)。
- OpenSpec 工作流：[规格索引](openspec/README.md)。通用技能是 `/openspec`，具体技能在 `.agents/skills/openspec-*`，升级后比对 `.claude/skills/` 同步副本。Claude Code 支持 `/opsx`。
- MCP 配置：`.mcp.json`（chrome-devtools 固定版本；Storybook 端点在 dev 时按需临时加入）
- CI 与自动化：`.github/workflows/` 按职责拆分，共用 `.github/actions/setup`；不接 AI PR 审查（第三方中转在 CI 不可用，改用 Ruleset 的 Copilot review）；依赖更新由 Renovate 提 PR，见 [README.md](README.md)
- 应用与共享包入口：[系统现状](doc/architecture/current.md)、[包级文档](README.md#包级文档)。BFF 负责认证和会话，领域逻辑属于 backend。
- 环境变量：[.env.example](.env.example) 声明变量名和默认值，根脚本的加载顺序与 Turbo 转发见[开发与联调](doc/development.md#环境变量)。应用启动时由 `@workspace/config` 校验。
- 编辑器：`.vscode/extensions.json` 推荐 `oxc.oxc-vscode`，`.vscode/settings.json` 配置默认格式化器与 `ui.shadcn.com` schema 信任域
- 每个 workspace 包有 `README.md`、`AGENTS.md` 与只做导入的 `CLAUDE.md`。具体入口见[包级文档索引](README.md#包级文档)。
- 包内技能：`packages/ui/.claude/skills/`（shadcn、migrate-radix-to-base）、`apps/backend/.claude/skills/` 与 `apps/bff/.claude/skills/`（Nest 官方 `@nestjs/skills`）；只在对应子树会话加载，与包级 `AGENTS.md` 冲突时以包级为准。
- Storybook 与 MCP：`packages/ui`（6006，启动后手动打开），端点为 `http://127.0.0.1:6006/mcp`，仅 dev 时可用；见 [packages/ui/AGENTS.md](packages/ui/AGENTS.md)
- 类型检查：`pnpm check-types`（Turbo）；profile 与约束见 [packages/typescript-config/AGENTS.md](packages/typescript-config/AGENTS.md)，共享类型包边界见 [packages/types/AGENTS.md](packages/types/AGENTS.md)
- 测试：`pnpm test`（Turbo，行覆盖率 ≥ 95%）、`pnpm test:watch`；profile 与测试文件约定见 [packages/vitest-config/AGENTS.md](packages/vitest-config/AGENTS.md)
- 版本与发布：Changesets 固定组统一十一个包版本；功能 PR 带 `pnpm changeset`，合并 main 后机器人开 Version Packages PR；根版本由 `scripts/sync-version.mjs` 同步，见本文「版本管理」节
- Lint 与格式化：`pnpm lint` / `pnpm format`（Turbo，十一个包并行）；根配置是 `.oxlintrc.json` / `.oxfmtrc.json`，根文件用 `pnpm format:root`（含 `.mcp.json`、`skills-lock.json`、`.github`、`renovate.json`、`knip.jsonc`），规则见本文「常用命令」节
- 依赖与死代码：`pnpm sherif`（依赖一致性）与 `pnpm knip`（死依赖 / 死引用，配置在 `knip.jsonc`）都进 `quality` workflow；`knip:fix` / `sherif:fix` 只在本地人工确认后使用
- 构建：`pnpm build`（Turbo，四个 app；desktop 复制前端静态导出）
- 提交前 hook：`pre-commit` 只对暂存文件跑 `oxlint --fix` / `oxfmt`，`commit-msg` 校验 conventional 提交信息；全量检查仍由 CI 负责，跳过用 `git commit --no-verify`，见本文「常用命令」节
- 文档入口：[文档索引](doc/README.md)、[文档写法与示例](doc/writing.md)。
