# 开发与联调

从仓库根目录运行以下命令，联调浏览器登录、注册和会话恢复，或构建 Windows 桌面包。单独运行某个应用时查[包级文档](../README.md#包级文档)。

## 准备工作区

准备满足 [package.json](../package.json) `engines` 最低要求的 Node.js 和 pnpm，Windows 下同时安装 Git for Windows。根 `devEngines.runtime` 锁定 Node.js 26.15.1，`packageManager` / `devEngines.packageManager` 锁定 pnpm 12.30.1；pnpm 自动下载所需版本并使用锁文件安装依赖。

```sh
pnpm install --frozen-lockfile
pnpm exec node --version # 应输出 v26.15.1
```

在项目内使用 `pnpm dev`、`pnpm build`、`pnpm test` 和 `pnpm exec` 等命令，子工作区也继承项目 Node。直接运行系统 `node` 仍可能使用全局版本。CI 通过 [.nvmrc](../.nvmrc) 准备启动环境；升级 Node 时同步该文件和根 `devEngines.runtime.version`，不需要更改系统全局默认版本。

如遇路径过长，检查 Git 的长路径设置或缩短仓库路径。Electron 打包依赖 [pnpm 工作区配置](../pnpm-workspace.yaml)中的 hoisted 布局。

## 启动浏览器和 BFF

1. 参照 [.env.example](../.env.example)，在根目录 `.env.development` 中填写 `SUPABASE_URL`、`SUPABASE_PUBLISHABLE_KEY` 和 `BFF_INTERNAL_TOKEN`。内部凭证至少 32 个字符，当前启动时已校验，服务间调用尚未接入。
2. 同时启动前端和 BFF。

   ```sh
   pnpm dev --filter=frontend --filter=bff
   ```

3. 打开 [BFF 健康检查](http://127.0.0.1:4000/health)，默认配置下应看到 `{"status":"ok","service":"bff"}`。接口说明见[本地 Swagger](http://127.0.0.1:4000/docs)。
4. 打开[登录页](http://localhost:3000/login/)，用测试账号登录，刷新工作台检查会话恢复，再退出。测试注册前，确认 Supabase 已启用邮箱确认且邮件模板输出八位验证码。实际收件和打包版测试进度见[认证验收](../openspec/README.md#认证验收)。

仅预览界面用 `pnpm --filter frontend dev`。要同时运行前端、BFF、backend 和 Electron，用 `pnpm dev`。Codex 桌面端也提供[项目快捷操作](../.codex/environments/environment.toml)。

## 环境变量

| 运行方式 | 加载位置 |
| --- | --- |
| 根 `pnpm dev`、`pnpm test`、`pnpm test:watch` | 根 `.env` → `.env.development` |
| 根 `pnpm build` | 根 `.env` → `.env.production` |
| 直接运行 BFF 或 backend 的包级命令 | 调用方提供环境变量 |
| 前端 `NEXT_PUBLIC_*` | Next 加载 `apps/frontend/.env.development` 或 `apps/frontend/.env.production` |

根脚本后加载的文件覆盖先前文件中的同名值。若某个任务读不到变量，对照 [turbo.json](../turbo.json) 检查任务转发和框架推断。当前 `test:watch` 未显式转发 BFF 变量。真实配置留在本机，只有公开信息才能使用 `NEXT_PUBLIC_` 前缀。

BFF 的 `BFF_UPSTREAM_TIMEOUT_MS`（默认 10000 毫秒）控制访问 Supabase 的单次请求超时，已列入 [.env.example](../.env.example) 与 `turbo.json` 的 `dev` / `build` / `test` 转发列表。

## 排查认证

| 现象 | 优先检查 |
| --- | --- |
| 健康检查连不上 | BFF 启动日志、必填变量和监听端口 |
| 健康检查通过，浏览器仍报跨域错误 | 开发页面是否从 `http://localhost:3000` 打开，主机名和端口均需匹配[来源白名单](../apps/bff/src/config/cors.ts) |
| 发码返回 `204` 却未收信 | 请求已受理。查邮件模板、SMTP 投递和发送日志 |
| 刷新工作台后回到登录页 | 查会话请求是否返回 `401`，再排查 BFF 重启或上游续期失败。浏览器断网时可在原页面重试 |

更多说明见[系统现状](architecture/current.md)和 [BFF 文档](../apps/bff/README.md)。

## 检查与构建

前端类型检查会先执行 `next typegen`，与生产构建一样需要合法的 `NEXT_PUBLIC_BFF_URL`。本地可在 `apps/frontend/.env.production` 中设置，默认联调地址见 [.env.example](../.env.example)。

| 任务 | 命令 |
| --- | --- |
| 类型、静态检查和格式 | `pnpm check-types`、`pnpm lint`、`pnpm format`、`pnpm format:root` |
| 各包测试或持续监听 | `pnpm test`、`pnpm test:watch` |
| Storybook 浏览器测试 | 首次执行 `pnpm exec playwright install chromium`，之后用 `pnpm --filter @workspace/ui test:storybook`。镜像和测试范围见[组件测试](../packages/ui/README.md#组件测试) |
| 依赖一致性、死引用和安全审计 | `pnpm sherif`、`pnpm knip`、`pnpm audit --audit-level=high` |
| Changeset 兼容检查和脚本测试 | `pnpm check:changesets`、`pnpm test:scripts` |
| OpenSpec 结构校验 | `pnpm exec openspec validate --all --strict` |
| 更新 BFF OpenAPI 快照 | `pnpm --filter bff openapi:export` |

Test 工作流分别运行根单元测试与 Storybook 浏览器测试。浏览器 job 先执行 `pnpm --filter @workspace/ui exec playwright install --with-deps chromium`，再运行 `pnpm --filter @workspace/ui test:storybook`；本地已有 Chromium 时直接运行后一个命令。

运行 `pnpm build` 构建应用并准备桌面渲染资源。制作 Windows ZIP 再执行 `pnpm --filter desktop make`。产物位置、离线启动和认证联调见[打包验证](../apps/desktop/README.md#打包验证)。

## 提交和发布

提交时 Husky 触发 lint-staged 与 Commitlint。全量检查见 [Quality](../.github/workflows/quality.yml)、[Test](../.github/workflows/test.yml)、[Build](../.github/workflows/build.yml) 和 [Security](../.github/workflows/security.yml)。升级工具链时对照 [CI 安装步骤](../.github/actions/setup/action.yml)核对 `.nvmrc`、根 `devEngines.runtime.version` 和两处 pnpm 版本声明。

功能 PR 用 `pnpm changeset` 记录包名、版本级别和摘要。[Release 工作流](../.github/workflows/release.yml)已使用支持元数据解析的 Action 2.2；仓库继续统一使用标准 frontmatter，不启用顶层 `_` 元数据。Quality 和 Release 都会先运行 `pnpm check:changesets` 校验这一约定。

合并功能 PR 后，发布流程创建或更新版本 PR，同步版本、CHANGELOG 和 BFF OpenAPI 快照。合并版本 PR 后新版本生效。私有包不发布到 npm，也不打 tag。

[Renovate](../.github/workflows/renovate.yml) 使用仓库密钥 `RENOVATE_TOKEN` 中的个人访问令牌创建 PR，以触发常规 CI。按[当前策略](../renovate.json)，依赖发布满一天后才进入更新流程。主版本、Node 与 pnpm 升级先在 Dependency Dashboard 审批。定时任务在北京时间周六 03:00 运行，落在 00:00–06:00 的锁文件维护窗口内，也支持手动触发。
