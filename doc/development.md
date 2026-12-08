# 开发与联调

从仓库根目录运行以下命令。本指南适用于浏览器开发、认证联调和 Windows 桌面打包。各包的独立命令见[包级文档](../README.md#包级文档)。

## 准备工作区

1. 安装 Node.js 26.13.1 或更新版本，以及仓库声明的 pnpm 12.18.0。Windows 使用 Git for Windows。
2. 安装锁文件记录的依赖。

   ```sh
   pnpm install --frozen-lockfile
   ```

   安装成功后，可以运行根目录的 `pnpm test`。如果 Windows 报路径过长，检查 Git for Windows 的长路径设置，或缩短仓库路径。Electron 打包使用 pnpm 的 hoisted 布局。
3. 需要运行 Storybook 浏览器测试时，再安装 Playwright 的 Chromium：

   ```sh
   pnpm exec playwright install chromium
   ```

   官方 CDN 不可达时用 `PLAYWRIGHT_DOWNLOAD_HOST=https://cdn.npmmirror.com/binaries/playwright pnpm exec playwright install chromium`。它只下载到本机缓存，不进入 `pnpm install`。

## 启动浏览器和 BFF

1. 从 [.env.example](../.env.example) 查变量名，在根目录的 `.env.development` 填写 `SUPABASE_URL`、`SUPABASE_PUBLISHABLE_KEY` 和至少 32 个字符的 `BFF_INTERNAL_TOKEN`。
2. 启动前端与 BFF。

   ```sh
   pnpm dev --filter=frontend --filter=bff
   ```

3. 在浏览器打开 `http://127.0.0.1:4000/health`。应看到 `{"status":"ok","service":"bff"}`。打开 `http://127.0.0.1:4000/docs` 可查看 HTTP 契约。
4. 打开 `http://localhost:3000/login/`。使用已有账号登录，或从注册页提交邮箱验证码。注册前请确认 Supabase 启用了邮箱确认，邮件模板输出八位验证码。实寄邮件和打包版认证的验收状态见 [OpenSpec 索引](../openspec/README.md)。

仅预览界面可执行 `pnpm --filter frontend dev`。启动包括 Electron 和 backend 在内的整套开发服务用 `pnpm dev`。Codex 桌面端也提供这些命令的[项目快捷操作](../.codex/environments/environment.toml)。

## 环境变量

| 调用方式 | 环境变量从哪里加载 |
| --- | --- |
| 根 `pnpm dev`、`test`、`test:watch` | 先加载根 `.env`，再加载根 `.env.development` |
| 根 `pnpm build` | 先加载根 `.env`，再加载根 `.env.production` |
| `pnpm --filter bff start:prod` 等包级服务命令 | 由调用方提供环境变量 |
| Next 的 `NEXT_PUBLIC_*` | 由 Next 从 `apps/frontend/.env.development` 或 `.env.production` 加载 |

后加载的文件覆盖前面同名值。Turbo strict 模式按任务的 `env` 和框架自动推断规则转发变量。根 `test:watch` 未显式转发 BFF 环境变量。变量名与默认值以 [.env.example](../.env.example) 为准，本地实际环境文件由 Git 忽略。

## 排查认证

| 看到的现象 | 优先检查 |
| --- | --- |
| BFF 健康检查连不上 | BFF 的启动日志、必填变量和绑定端口 |
| 健康检查通过，浏览器仍报跨域错误 | 前端是否通过 `http://localhost:3000` 打开。BFF 按来源匹配白名单 |
| 注册发码返回 `204`，收件箱没收到邮件 | Supabase Auth 的确认邮件模板、SMTP 投递和发送日志。接口的状态表示请求已受理 |
| 刷新工作台后回到登录页 | 会话查询是否为 `401`，例如 BFF 是否重启。临时网络错误会显示重试入口 |

状态码和认证链路见 [BFF 文档](../apps/bff/README.md)和[系统现状](architecture/current.md)。

## 检查与构建

| 任务 | 命令 |
| --- | --- |
| 类型和静态检查 | `pnpm check-types`、`pnpm lint`、`pnpm format`、`pnpm format:root` |
| 全量测试或本地 watch | `pnpm test`、`pnpm test:watch` |
| Storybook 组件测试 | `pnpm --filter @workspace/ui test:storybook` |
| 依赖一致性、死依赖、安全审计 | `pnpm sherif`、`pnpm knip`、`pnpm audit --audit-level=high` |
| Changeset 兼容检查 / 根脚本测试 | `pnpm check:changesets`、`pnpm test:scripts` |
| OpenSpec 结构校验 | `pnpm exec openspec validate --all --strict` |
| 构建应用 | `pnpm build` |
| 重新生成 BFF HTTP 契约 | `pnpm --filter bff openapi:export` |

前端类型检查先执行 `next typegen`，会加载生产配置，需要合法的 `NEXT_PUBLIC_BFF_URL`：本地可放在 `apps/frontend/.env.production`，或临时执行 `NEXT_PUBLIC_BFF_URL=http://127.0.0.1:4000 pnpm --filter frontend check-types`。`next-env.d.ts` 由 Next 生成并被 Git 忽略，不要提交。CI 的 Quality 工作流用仓库变量 `NEXT_PUBLIC_BFF_URL`，未配置时回退到 `http://127.0.0.1:4000`。

打包 Windows 桌面应用时，先执行 `pnpm build` 产出静态前端，再执行 `pnpm --filter desktop make`。ZIP 路径和打包后验证方式见[桌面端文档](../apps/desktop/README.md#打包验证)。

## 提交和发布

安装依赖时，Husky 配置提交钩子。提交前对暂存的代码和配置运行 lint-staged，提交信息由 Commitlint 校验。全仓检查看 [GitHub Actions 配置](../.github/workflows/)。

CI 的 pnpm 版本不显式传入：`pnpm/action-setup` 先读根 `package.json` 的 `devEngines.packageManager`，没有再读 `packageManager`。升级 pnpm 时两处一起改，Node 版本仍取自 `.nvmrc`。

| 工作流 | 验证内容 |
| --- | --- |
| [Quality](../.github/workflows/quality.yml) | 静态检查、类型检查、Changeset 兼容与依赖一致性 |
| [Test](../.github/workflows/test.yml) | 测试和覆盖率产物 |
| [Build](../.github/workflows/build.yml) | 前端静态产物、桌面渲染资源和服务端构建 |
| [Security](../.github/workflows/security.yml) | Actions 安全检查和高危依赖审计 |

功能 PR 按仓库约定带 Changeset。合并到 `main` 后，发布工作流创建或刷新版本 PR，同步包版本、CHANGELOG 和 BFF OpenAPI 快照。本仓库交付私有工作区包及桌面构建产物。发布行为以 [release.yml](../.github/workflows/release.yml) 为准。

Changeset 只写标准 frontmatter（包名 + `major` / `minor` / `patch`）和 Markdown 摘要；不要使用 changelog-github v2 的顶层 `_` 元数据。当前 Release Action v2.1.2 会在运行版本脚本前用旧解析器读取 Changeset，`_` 会被当成包名并失败，因此 Quality 与 Release 都会先运行 `pnpm check:changesets` 拦截。等升级 Release Action 并单独验证解析器后再启用 `_:`，不要恢复已被插件 v2 移除的旧正文覆盖语法。

Renovate 由 [renovate.yml](../.github/workflows/renovate.yml) 自托管运行：北京时间每周六 03:00 触发，也可在 Actions 里手动运行。依赖发布满 24 小时由它提 PR，锁文件维护在同一窗口内随每周运行执行（北京时间 00:00–06:00）。major 更新不直接开 PR，先出现在 Dependency Dashboard，人工勾选后才创建；patch/minor 直接开 PR；Node 与 pnpm 的升级也走 Dashboard 审批。需要在仓库 secret 里配置 `RENOVATE_TOKEN`（细粒度 PAT，仅授权本仓库，Contents / Pull requests / Issues / Workflows 读写）；用 PAT 而不是 `GITHUB_TOKEN`，否则 Renovate 创建的 PR 不会触发 CI。依赖 PR 走现有 CI 和人工合并，策略见 [renovate.json](../renovate.json)。
