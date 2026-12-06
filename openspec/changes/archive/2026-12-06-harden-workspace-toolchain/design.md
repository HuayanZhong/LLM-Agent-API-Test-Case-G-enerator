# Design

## Context

截至审查基线 `72ec52a`，冻结安装、66 项 catalog 一致性核对、297 个测试、根构建、Storybook 11.0.2 的静态构建和 MCP 实测、BFF OpenAPI 快照对比以及 Windows x64 ZIP 打包均已通过。Windows 打包版实际启动、真实 Supabase 认证与版本 PR 不在这批结果的覆盖范围内。问题与边界见 [proposal.md](proposal.md)。

前端独立类型检查当前只跑 `tsc --noEmit`。Next dev 生成 `.next/dev/types` 引用，生产构建与 `next typegen` 生成 `.next/types` 引用，二者写的是同一份 `next-env.d.ts`；Next 官方建议忽略该文件。`next typegen` 加载生产阶段的 Next 配置，因此也经过项目已有的 `NEXT_PUBLIC_BFF_URL` 校验。发布方面，工程的 CLI 3.1.0 识别 `_` 元数据，而 SHA 固定的 `changesets/action` v2.1.2 在运行自定义版本命令前使用旧解析器读取 Changeset；本地 `changeset:status` 通过不能证明该 Action 兼容。

## Goals / Non-Goals

**Goals:**

- 以同一审查基线修正配置与文档，在干净检出、无既有 Next 产物的条件下验证工具链。
- 将发布格式不兼容提前暴露，区分本地可重复验证与真正依赖外部环境的验收。
- 用现有业务规格验收认证和桌面行为，不把构建成功当作运行成功。

**Non-Goals:**

- 不改变业务接口、静态路由、窗口安全配置、验证码政策、会话续期逻辑或 Storybook 组件源码。
- 不升级 Node、pnpm、Release Action 或其他已解析依赖，不重写版本管理流程，不开启 `_` 元数据、npm 发布或标签。
- 不写入生产 Supabase、不为本次验证触发仓库写入，不扩展 Storybook 为默认 CI 构建或常驻 MCP。

## Decisions

### 1. 精确调整工作区策略，不重算依赖树

删除整段过期 `minimumReleaseAgeExclude`，保留 `minimumReleaseAge: 1440`、`engineStrict`、`nodeLinker: hoisted` 与 `allowBuilds`。锁定中的 `skills`、`node-gyp` 仍各自声明 `tar` 7，保留两条 `^8.0.5` override；用 `GHSA-7c32-79xj-j3jp` 解释 `8.0.2` 门槛，说明 `GHSA-72fp-85cc-g945` 自 `8.0.0` 修复。只有某一路上游去掉 override 后也能解析到安全版本，才单独撤掉那一路覆盖。

只将实验性 CHANGELOG 模板的依赖精确钉到已解析的 `2.0.1`；兼容性检查直接声明现有锁中的 `@changesets/read` 1.1.0，不引入新解析版本。通过 pnpm 再生成锁文件，核对只产生预期的 catalog/importer 元数据变化，不手改锁，也不批量抬高其他 catalog 下限。CI 安装继续不传 `version`：说明固定 Action 优先用 `devEngines.packageManager`，否则才读 `packageManager`；两个字段都保留当前 `12.18.0` 并同步维护。没有理由为这次审查改 Node/pnpm 或 Renovate 调度。

### 2. 只让前端类型检查生成路由类型

在根 `.gitignore` 精确忽略 `apps/frontend/next-env.d.ts` 并停止跟踪该生成文件，保留现有 `tsconfig.json` 对生产和开发类型目录的引用。将 Next 生成接入前端包的 `check-types`，先跑 `next typegen`、成功后再跑 `tsc --noEmit`。不通过先构建整个应用、在 Git 中来回提交两个版本，或修改 `next.config.ts` 放宽生产校验来解决。

为 `frontend#check-types` 保留 `^check-types` 依赖，并在 strict 模式显式传递 `NEXT_PUBLIC_BFF_URL`。初期只对这个有生成副作用的任务关闭 Turbo 缓存，避免命中缓存却没有类型或恢复与开发进程共享的 `.next` 文件；其他包的类型检查缓存保持原样。Quality 的类型检查步骤显式使用 GitHub 仓库变量或同 Build 一致的回环默认 URL；本地可通过 `apps/frontend/.env.production` 或命令环境提供合法 URL。类型生成不要求 BFF 服务在线，也不需要认证密钥。

### 3. 在不修改发布 Action 的情况下挡住已知格式差异

用根目录脚本调用公开的 `readChangesets` 读取发布会扫描的 Changeset；检查解析后的顶层 `metadata`，不以正则扫描 Markdown 正文，也不通过 `changeset status` 强制所有维护改动补 Changeset。存在 `_` 元数据时按文件列出原因，提示改用标准包版本 frontmatter 和 Markdown 摘要并非零退出；允许普通、空 Changeset 以及正文中提到 `_:` 的文件。用同一命令接入 Quality，先在 PR 阶段发现问题，并在 Release 的 Action 之前复用，防止直接推送绕过检查。

保持 Release 现有触发路径，不因仅修改锁文件就开版本 PR；本次固定插件后另用临时检出、普通非空 Changeset 和本地模拟 GitHub 元数据跑实际版本脚本，验证单一引用格式、`## x.y.z` 版本标题、固定组与根版本同步及 BFF OpenAPI 版本。真实 Version Packages PR 随下一次正常带普通 Changeset 的合并由人工观察，或者在另行授权的测试仓库验收。不得为了验收提交一次性版本变更、推送分支或创建 PR。若未来要支持 `_`，先独立验证新版 Action 解析器和发布链路，再撤掉此限制；不恢复已被插件 v2 移除的旧正文覆盖语法。

### 4. 同步真实开发入口，分开记录不同层次的验收

Storybook 文档以当前 11.0.x 工具行为为准：保留 `storybook` 与 `build-storybook` 命令，默认手动打开 6006 页面；MCP 仅在开发态临时连接，`docs-list` 等工具可用，不启用 `test-run`，说明已实际出现的 `review-create` 会更新当前预览的审查状态。新 CLI 操作如需文档示例，用 `tools` / `skills`，不把新版 CLI 或生成声明托管块当作升级授权。更新当前文档、OpenSpec 上下文及活跃变更入口，历史归档保持原样。

自动和本地可重复验证记录版本、命令与退出结果。Windows x64 验收从本次 ZIP 解压物启动，分别记录 `app://bundle`、离线静态页与 404、标题栏及深浅主题、生产 DevTools 限制，并与 ASAR 资源/入口检查区分。认证先在另行确认的非生产 Supabase 项目，用专用测试账户与实际收件箱验收发码、重发、验码、重复注册，随后在打包版对接回环 BFF 验证登录、刷新恢复、临近到期续期和退出；用观察会话行为验证续期，不打印或提交 token。若真实账户、收件箱或可观察续期的会话条件不可用，逐项注明未验与所缺条件，不修改生产配置、缩短项目会话期限或以 mock 填充实测记录。

## Risks / Trade-offs

- [类型检查多了一次 Next 配置加载] → 仅前端付出生成开销；提供明确本地命令与 CI URL，缺失或无效时保留可解释的错误。
- [Changeset 检查新增直接开发依赖] → 复用已经解析的版本和官方公开 API，避免自制 YAML 解析器；仅限制已确认不兼容的元数据。
- [本地版本脚本成功不等于 GitHub Action 成功] → 单独记录真实版本 PR 的结果；不扩大 workflow 权限，也不把未运行写成通过。
- [实测依赖 Windows GUI、收件箱及授权环境] → 保留可分别执行的验收步骤和证据；受阻时说明未验范围，不借机修改业务流程或安全边界。

## Migration Plan

1. 先更新配置、锁文件和注释，在干净检出核对依赖解析及冻结安装。若出现未计划的版本变化，停止并缩小锁文件差异，不移除安全覆盖来规避报错。
2. 落地类型生成和发布前检查，先在干净环境跑正反例，再同步 CI 与使用文档。需要回退时按子任务分别撤销：类型生成同时恢复包脚本、CI/Turbo 配置与跟踪文件；发布检查同时撤去 CI 接线与新增直接依赖。供应链安全配置不随机制回退而放宽。
3. 完成自动验证、Storybook 和 Windows 本地烟雾；真实邮件和真实版本 PR 只在获准后执行。记录实际结果后再决定归档，尚未实测的项目保持待验。
