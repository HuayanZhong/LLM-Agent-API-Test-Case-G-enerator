# Proposal

## Why

最近的依赖升级通过了冻结安装、测试和主要构建，但留下了过期的供应链例外、与当前工具版本不一致的文档，以及 Next 开发与构建反复改写已跟踪类型文件的问题。发布链路也有本地 CLI 与 GitHub Action 的兼容差异，真实发布、Windows 打包版运行和真实认证仍需独立验收。

## What Changes

- 删除已过期的 pnpm 发布等待期例外，保留 24 小时等待、`nodeLinker: hoisted` 及两条 `tar` 覆盖；更正 `tar` 修复门槛对应的安全公告。仅将使用实验模板的 `@changesets/changelog-github` 精确锁在当前解析的 `2.0.1`，不借此再升级其他依赖。
- 同步 Storybook 11、MCP 工具和启动说明，修正 CI 对 pnpm 双字段及读取优先级的说明；继续保留现有 Storybook 命令、组件与归档记录。
- 停止跟踪 Next 生成的 `next-env.d.ts`。将前端路由类型生成接入现有类型检查，明确本地与 CI 的 BFF URL 输入，保留严格生产构建校验。
- 明确当前发布 Action 只接受兼容的普通 Changeset：在 PR 检查中提前拦截不兼容的 `_` 元数据；用普通 Changeset 验证 CHANGELOG 模板、同步版本与 BFF OpenAPI 导出，并约定真实 Version Packages PR 的人工验收。此变更不启用 `_` 元数据，不发布 npm、不打 tag。
- 在同一变更下记录 Storybook、Windows 打包版和 Supabase Auth 的验收。真实邮件、测试账户和 GitHub 写入只能在另行确认的环境与权限下进行；缺少前置条件时记录为待验，不以本地 mock 或 ZIP 生成代替。

## Capabilities

### New Capabilities

无。本变更仅维护依赖策略、开发与发布工具链，并复验已经存在的行为。

### Modified Capabilities

无。不改变前端页面、桌面运行、注册、登录、会话、BFF HTTP 契约或交付形式；验收沿用既有主规格。不新增差量规格（`skip_specs: true`）。

## Impact

- 工作区与 CI：`pnpm-workspace.yaml`、`pnpm-lock.yaml`、`package.json`、`.github/actions/setup/action.yml`、质量与发布相关配置。兼容性检查将锁文件已有的 `@changesets/read` 声明为直接开发依赖，不引入新的解析版本。
- 类型生成：根 `.gitignore`、前端类型检查脚本和生成声明、`turbo.json`、Quality 工作流及开发文档。生产 `NEXT_PUBLIC_BFF_URL` 校验规则与静态导出路径不变。
- 文档与验收：Storybook、开发发布与协作入口、OpenSpec 当前上下文，以及本变更的验收清单。不会为补验修改 Auth 或桌面业务实现。
