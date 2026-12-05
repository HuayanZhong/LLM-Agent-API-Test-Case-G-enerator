# Tasks

## 1. 认证切片迁移

- [x] 1.1 用 `git mv` 把 `apps/frontend/src/app/(auth)/_components/{brand,forms,fields}` 迁到 `apps/frontend/src/features/auth/components/`，把 `_hooks/*` 迁到 `features/auth/hooks/`，把 `_lib/*` 迁到 `features/auth/lib/`，把 `features/auth/{auth-api,session-storage}.ts` 迁到 `features/auth/api/`；验证 `git status` 显示重命名，`src/app/(auth)/_components`、`_hooks`、`_lib` 不再有文件。
- [x] 1.2 更新 `app/(auth)/layout.tsx`、`login/page.tsx`、`register/page.tsx` 以及表单/字段/hook/lib 之间的 import：跨目录用 `@/features/auth/*`，feature 内部用相对路径；验证 `pnpm --filter frontend check-types` 退出 0，源码中不再出现旧的 `_components/brand|forms|fields`、`_hooks/`、`_lib/` 路径。
- [x] 1.3 更新 `apps/frontend/__tests__` 中所有认证相关 import 与 `vi.mock`（`auth-api.test.ts`、`login.test.tsx`、`register*.test.tsx`、`workspace.test.tsx`、`use-remembered-email.test.tsx`、`validate-auth.test.ts` 等）到新路径；验证 `pnpm --filter frontend test` 通过且行覆盖率 ≥ 95%。
- [x] 1.4 更新 `apps/frontend/README.md` 的目录树与认证组件路径、`apps/frontend/CLAUDE.md` 的“认证私有组件”条目；验证文档中出现的每个认证路径都存在。

## 2. Provider 与共享组件分层

- [x] 2.1 用 `git mv` 把 `src/components/layout/{theme-provider,locale-provider,click-spark-provider}.tsx` 迁到 `src/providers/`；`app/layout.tsx` 改为从 `@/providers/*` 引用，`components/controls/locale-toggle.tsx` 改为从 `@/providers/locale-provider` 引用；验证 `pnpm --filter frontend check-types` 通过，`components/layout` 只剩 `app-titlebar.tsx`。
- [x] 2.2 检查 `components/layout`、`components/controls`、`providers` 之间的 import，确认方向为 `layout → controls → providers` 且无环；验证 `grep` 不存在 `controls` import `components/layout` 或 `providers` import `features/app` 的边。
- [x] 2.3 更新 `apps/frontend/__tests__` 中 provider、toggle、titlebar 相关 import（`locale-provider.test.tsx`、`locale-toggle.test.tsx`、`locale-switch.test.tsx`、`register-locale.test.tsx`、`theme-provider.test.tsx`、`click-spark-provider.test.tsx`、`app-titlebar.test.tsx` 等），运行 `pnpm --filter frontend test`；验证通过且行覆盖率 ≥ 95%。
- [x] 2.4 更新 `apps/frontend/CLAUDE.md` 的“全局组件按职责”条目、`apps/frontend/AGENTS.md` 的组件分层行、根 `AGENTS.md` 的对应描述；验证路径与规则一致。

## 3. 配置与共享 BFF client

- [x] 3.1 新增 `src/config/env.ts`（`BFF_URL`）与 `src/config/app.ts`（`APP_VERSION`）；把 `login-brand-panel.tsx` 的版本 import 改为 `@/config/app`；验证 `pnpm --filter frontend check-types` 通过，源码中不再出现五级相对路径 import 包根 `package.json`。
- [x] 3.2 新增 `src/lib/bff-client.ts` 单例；把 `features/auth/api/auth-api.ts` 的每次 `client()` 调用改为 `bffClient`，保留 `retry: 0`、`cache: "no-store"` 与默认超时；验证 `auth-api.test.ts` 对方法、路径、请求头和错误体的断言全部通过。
- [x] 3.3 检查 `NEXT_PUBLIC_BFF_URL` 与 `http://127.0.0.1:4000` 只出现在 `src/config/env.ts`，其他源码通过导入读取；验证 `grep` 结果只有一处。
- [x] 3.4 更新 `apps/frontend/README.md` 与 `apps/frontend/CLAUDE.md` 的配置/请求层说明（`config/`、`lib/bff-client.ts`、`src/hooks` 预留）；验证文档中的路径与命令可用。
- [x] 3.5 在 `apps/frontend` 加入 `@workspace/config` 依赖，并在 `next.config.ts` 做构建期校验：生产要求 `NEXT_PUBLIC_BFF_URL` 为合法 URL，开发允许缺省；验证 `NEXT_PUBLIC_BFF_URL=not-a-url pnpm --filter frontend build` 以 `EnvError` 失败，正常 `pnpm --filter frontend build` 通过。

## 4. 会话 hook 与工作台

- [x] 4.1 新增 `src/features/auth/hooks/use-session.ts`，原样迁移 `workspace/page.tsx` 的 `SessionView` 状态、恢复 effect、401 清理/跳转、非 401 重试、退出同步锁与 `logoutState`；验证 hook 的公开返回类型显式声明。
- [x] 4.2 `workspace/page.tsx` 改为调用 `useSession`，保留 `"use client"`、三种视图 JSX、按钮文案与 `router` 行为；验证 `workspace.test.tsx` 的加载、成功、401、临时故障重试、退出成功/失败断言全部通过。
- [x] 4.3 更新 `apps/frontend/CLAUDE.md` 的“工作台/会话”条目与 `apps/frontend/README.md` 的相关描述，说明 `use-session.ts` 的归属；验证链接可达。
- [x] 4.4 运行 `pnpm --filter frontend test`，确认 workspace 相关行仍被覆盖、总行覆盖率 ≥ 95%。

## 5. 类型声明与项目文档同步

- [x] 5.1 用 `git mv` 把 `src/i18n.d.ts` 迁到 `src/types/i18n.d.ts`；验证 `pnpm --filter frontend check-types` 通过，next-intl 的 `useTranslations` 类型仍可用。
- [x] 5.2 更新 `doc/architecture/current.md` 的关键代码链接（auth-api、workspace、`features/auth` 新路径）；更新 `openspec/config.yaml` 的 `context` 中“前端全局组件…认证私有组件…”一段为 feature 切片口径；验证 `pnpm exec openspec validate --all --strict` 通过。
- [x] 5.3 确认 `openspec/changes/restructure-frontend-layering/specs/frontend-components/spec.md` 的 MODIFIED/ADDED requirements 与实现路径逐条一致；确认 `openspec/specs/frontend-components/spec.md` 的 Purpose 已是新口径；验证 `pnpm exec openspec validate --all --strict` 无警告。
- [x] 5.4 检查根 `README.md`、根 `CLAUDE.md`、根 `AGENTS.md` 是否仍引用旧前端目录（`src/app/(auth)/_components`、`components/layout` 中的 Provider）；逐条更新并验证链接可达；无需更新时在本任务记录原因。根 README / CLAUDE / AGENTS 没有旧前端目录引用，无需更新。

## 6. 集成验证

- [x] 6.1 运行 `pnpm --filter frontend check-types`、`pnpm --filter frontend test`、`pnpm --filter frontend lint`、`pnpm --filter frontend format`，全部退出 0，行覆盖率 ≥ 95%。
- [x] 6.2 运行 `pnpm --filter frontend build`；对比构建前记录的 `out/` 清单，确认 `/login/`、`/register/`、`/workspace/`、`/`、`404.html` 与 `_next/` 路径不变，且没有新增路由。
- [x] 6.3 运行 `pnpm knip` 与 `pnpm sherif`，确认没有死文件、死导出、未声明依赖或 workspace 不一致。
- [x] 6.4 运行 `pnpm exec openspec validate --all --strict`，确认所有主规格与本变更 delta 全部通过。

## Workflow follow-up

- 评审与验证完成后归档本变更。
- 归档后确认 `frontend-components` 主规格已合并 3 条 MODIFIED 与 3 条 ADDED requirement。
- 后续可选变更：测试目录按领域分组、`LocaleProvider` 路由标题映射外移、工作台 metadata、Oxlint/Steiger 依赖边界。
