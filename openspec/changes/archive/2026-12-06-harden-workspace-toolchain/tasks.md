# Tasks

## 1. 工作区依赖与安装策略

- [x] 1.1 移除 `minimumReleaseAgeExclude`，保留 `minimumReleaseAge: 1440`、hoisted 布局、引擎检查、安装脚本策略和两条 `tar` 覆盖；用对应安全公告校正 `8.0.2` 的注释。核对两条间接依赖仍解析到 `tar@8.0.5`，且新的冻结安装不靠已过期例外。
- [x] 1.2 精确锁定 `@changesets/changelog-github` 为现有 `2.0.1`，把现有 `@changesets/read` 1.1.0 声明为根直接开发依赖并复用其原锁定版本。用 pnpm 更新锁文件，确认其他既有 catalog/importer 没有漂移，再运行 `pnpm install --frozen-lockfile`、`pnpm sherif`。
- [x] 1.3 修正 setup action 注释、根协作说明和开发发布文档：CI 仍省略 `version`，实际优先级是 `devEngines.packageManager` 再 `packageManager`。对照固定的 action 源码与根配置核对两处均为 `12.18.0`，运行 `pnpm format:root`，不动 Node/pnpm 版本或 Renovate 调度。

## 2. Next 生成声明与类型检查

- [x] 2.1 精确忽略并停止跟踪 `apps/frontend/next-env.d.ts`；前端 `check-types` 串联 `next typegen` 与 `tsc --noEmit`。在无 `.next` 和无类型声明的临时检出验证：合法回环 URL 时能生成声明并通过，缺失或非法 URL 时明确失败且未进入 `tsc`；不更改 `next.config.ts` 的生产校验。
- [x] 2.2 为 `frontend#check-types` 明确保留任务依赖、传递 URL、关闭该任务缓存；Quality 的类型检查步骤用与 Build 一致的仓库变量/回环默认值。同步根开发指南、项目协作说明和前端包级说明，解释本地提供 URL 的方式及声明由 Next 管理。用根 `pnpm check-types --force` 和包级命令验证，确认 dev、typegen、build 不再产生被跟踪的类型文件差异，静态路由不变。

## 3. 发布格式兼容与版本输出

- [x] 3.1 用 `@changesets/read` 编写只读的根发布兼容检查，命名并接入根脚本。用临时 fixture 与 `node --test` 覆盖普通、空 Changeset、正文出现 `_:`、frontmatter 使用 `_:` 及带引号的 `_` 键；不兼容时输出文件名、易懂的改写提示并非零退出。检查无 Changeset 的现状也成功，不添加临时 fixture 到正式 `.changeset/`。
- [x] 3.2 同一检查接入 Quality 和 Release Action 之前，不改变现有发布触发路径、权限、发布与标签设置；在开发指南说明支持的 Changeset 写法及何时可启用 `_`。核对现有 Actions SHA 固定，运行根格式检查、脚本测试和 `pnpm knip`，保证脚本在仓库校验配置内可发现。
- [x] 3.3 在临时检出用普通非空 Changeset 和本地模拟 GitHub 元数据执行 `pnpm changeset:version`；验证固定组和根版本一致、`CHANGELOG` 的 `## x.y.z` 标题及每条摘要只保留一个引用、BFF `openapi.json` 随版本重新生成。测试不用真实 GitHub token，不提交临时改动，不创建 PR 或 tag。

## 4. Storybook 文档与冒烟

- [x] 4.1 更新 UI README、包及根协作说明、OpenSpec 当前上下文与活跃变更索引，写明 Storybook 11 启动后手动访问 6006、MCP 仅 dev 可用、`review-create` 的作用与不启用 `test-run`；如有旧 `ai` 命令示例，换成现行 `tools` / `skills`，保留历史归档。运行 `pnpm --filter @workspace/ui build-storybook`，并在临时回环 dev 服务验证索引、`tools/list` 与 `docs-list` 返回真实组件条目；记录版本、数量和实际工具集后停止服务。

## 5. 发布候选与既有行为验收

- [x] 5.1 在干净检出运行全量 lint、format、类型检查、测试（包含现有覆盖率门槛）、根构建与 `pnpm exec openspec validate --all --strict`，重新生成 BFF OpenAPI 并核对无意外契约差异；记录结果，不用缓存命中替代本次验证。
- [x] 5.2 Windows x64 重新打包并检查 ASAR 的渲染资源、入口和 preload。实际解压运行 ZIP，按桌面文档验收 `app://bundle`、离线静态页面和 404、WCO 与主题、生产 DevTools 限制及不由壳启动本地服务端口；分别记录生成、检查、启动的证据，必要时注明缺失的 GUI 条件。
- [ ] 5.3 确认获得专用非生产 `Supabase` 测试环境、测试邮箱和允许发信的授权后，验证真实注册发码、重发、邮件确认、验码和重复注册；再用 Windows 打包版经回环 BFF 验证密码登录、刷新恢复、临近到期续期和退出。记录逐场景结果，不保存邮箱、验证码、密码或 token；缺少条件的场景标明待验，不以 Mock 判通过。

## 验证记录

- 2026-12-06，基于 `72ec52a` 加本次工作区改动；临时干净副本通过 `pnpm install --frozen-lockfile`，无 `minimumReleaseAgeExclude` 时供应链校验通过；`skills` 与 `node-gyp` 均解析 `tar@8.0.5`。
- 锁文件只新增 `@changesets/read` 1.1.0 的 catalog/importer 条目，并把 changelog-github specifier 改为 `2.0.1`，无其他版本漂移；`pnpm sherif` 通过。
- `scripts/__tests__` 8 项通过；现状 `pnpm check:changesets` 退出 0；`pnpm knip` 与 `pnpm format:root` 通过。
- 干净副本中 `pnpm check-types --force` 通过；合法 URL 生成 `next-env.d.ts`，缺失/非法 URL 在 `next typegen` 阶段失败（未进入 `tsc`）；二次根检查中前端任务不走缓存，`next typegen` 不产生被跟踪差异。
- 临时副本模拟版本：用标准 frontmatter + `_: {pr: 123}` 提供模拟 GitHub 元数据，`pnpm changeset:version` 退出 0；11 个包与根版本均为 `0.5.0`，CHANGELOG `## 0.5.0` 且摘要行只有 1 个引用，BFF `openapi.json` 版本 `0.5.0`（本地 GraphQL mock，无真实 token、无推送）。该 `_` 仅用于模拟，正式 Changeset 仍由 `pnpm check:changesets` 拦截。
- Storybook `11.0.2`：`build-storybook` 退出 0；临时回环 dev 索引 25 个 story / 8 个 docs；MCP 工具 `docs-list`、`docs-show`、`docs-show-story`、`stories-changed`、`stories-find-by-component`、`stories-preview`、`review-create`，无 `test-run`；`docs-list` 返回 Button。
- 干净副本全量：`pnpm lint --force`、`format --force`、`format:root`、`check-types --force`、`test --force`（61 个测试文件、297 个用例、覆盖率门槛通过）、`build --force`、`openspec validate --all --strict`（14 项）均退出 0；根构建产出 5 个静态路由，重新导出的 BFF `openapi.json` 与仓库快照一致。
- Windows x64：ZIP `ApiTestAgent-win32-x64-0.4.1.zip`（158,907,448 字节，SHA-256 `a3a7f8e2c662881e08dbddeeb82217f9478833a37c955c999854da21c8e2c426`）；ASAR 入口 `.vite/build/main.cjs`、`preload.cjs` 与 `renderer/{index,login,register,workspace,404}.html` 存在。解压运行后 `location.origin=app://bundle`，`window.desktop` 仅 `platform`/`versions`/`setTitleBarTheme`，`require`/`process` 为 `undefined`，未知路径显示 404，F12 未产生 DevTools target；3000/4000/5000 均无监听，9222 仅测试参数引入。深浅主题窗口截图见 [evidence/](evidence/)。
- 2026-12-06 用户报告桌面端开发环境测试通过。按对话理解为 Electron 开发壳加载本地前端；未记录具体账号与流程，不视为打包版或真实邮件验收。5.3 仍待验。
- 真实 Supabase 注册、邮件与打包版登录流程：**待验**。按用户决定，本次不连接现有项目；未获得专用非生产 Supabase 项目、可收信测试邮箱与发信授权。待验场景：注册发码、重发、邮件确认、验码、重复注册；打包版密码登录、刷新恢复、临近到期续期、退出。补齐条件后按 5.3 执行，不用 Mock 代替。

## Workflow follow-up

- 下一次正常带普通 Changeset 的合并后，由维护者核对真实 Version Packages PR 的版本、CHANGELOG 和 OpenAPI 快照；若另有授权测试仓库，可提前验收。未观察到真实 workflow 前只记录本地模拟结果，不为触发发布单独提交或推送。
- 审查实现及验收记录后再决定归档；保留未完成的外部验收、原因及后续条件，不回写历史归档为本次实测结果。
