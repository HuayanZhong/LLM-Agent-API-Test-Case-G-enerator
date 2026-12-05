# Proposal

## Why

前端已经有路由私有的 `_components` / `_hooks` / `_lib`，但认证域没有单一归属：`features/auth` 只有 BFF 请求与会话存储，表单、字段、hook、校验和错误键留在 `app/(auth)/_*`；`workspace/page.tsx` 还把会话恢复、重试与退出状态机内联在页面里。接入用例生成、执行、报告与知识库之前，如果没有可复制的 feature 目录模板和明确的依赖方向，每个业务域都会各自决定放哪，最终重新出现跨层深路径和职责漂移。

## What Changes

- `app/` 收缩为路由装配层：只保留 `page.tsx`、`layout.tsx`、metadata 与极薄组合，不承载领域状态机。
- `features/auth` 扩为完整垂直切片：`api/`、`components/{brand,forms,fields}`、`hooks/`、`lib/`；认证请求、UI、hook、校验、常量归一处。
- 从 `workspace/page.tsx` 抽出会话恢复、重试与退出状态机到 `features/auth/hooks/use-session.ts`，页面只保留视图组合。
- 全局 Provider 从 `components/layout/` 移到 `providers/`；`components/layout/` 只留窗口 chrome，`components/controls/` 依赖 `providers/` 的上下文 hook。
- 新增 `src/config/`（`env.ts` 的 BFF 地址、`app.ts` 的应用版本）与 `src/lib/bff-client.ts`（单例 ky 客户端）；认证 API 不再每次调用新建实例或内联 `NEXT_PUBLIC_BFF_URL`。
- `src/i18n.d.ts` 并入 `src/types/`；`src/hooks/` 作为跨 feature hooks 的预留落点，对齐 `components.json` 的 hooks alias。
- 测试继续留在根 `__tests__/`，本次只更新 import 与 mock 路径；测试目录分组留到后续变更。
- 更新 `frontend-components` 能力：Provider 位置、认证组件位置、feature 切片、共享层与依赖方向。
- 不改 URL、静态导出产物、认证行为、`packages/ui`、`components.json` aliases 或 BFF 契约。

## Capabilities

### New Capabilities

无。

### Modified Capabilities

- `frontend-components`: 修改“全局组件按职责分层”和“认证私有组件按域分组”；新增“业务域按 feature 聚合”“共享层与依赖方向”“请求与配置集中”；扩展“目录重排不改变行为”的适用范围到 `features/`、`providers/`、`config/`、`lib/`。Purpose 从“组件目录分层”扩展为“前端目录分层与依赖方向”。

## Impact

- `apps/frontend/src/app/`：`(auth)` 布局与登录/注册页的 import、`workspace/page.tsx` 的视图组合。
- `apps/frontend/src/features/auth/`：新增 `api/`、`components/`、`hooks/`、`lib/`；新增 `use-session.ts`。
- `apps/frontend/src/providers/`、`config/`、`lib/bff-client.ts`、`hooks/`、`types/`：新增或迁移。
- `apps/frontend/__tests__/`：import 与 `vi.mock` 路径更新；测试文件不移动。
- 文档：`apps/frontend/README.md`、`CLAUDE.md`、`AGENTS.md`、根 `AGENTS.md`、`doc/architecture/current.md`、`openspec/config.yaml`。
- 依赖与包：无新增依赖；不改 `packages/*`；不改 BFF、桌面壳或静态导出配置。
