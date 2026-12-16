# Tasks

## 1. 基线

- [x] 1.1 在改动前运行 `pnpm --filter frontend check-types`、`pnpm --filter frontend test`、`pnpm --filter frontend build` 并全部通过；记录 `out/` 中已有的路由产物清单（登录、注册、工作台、根页、404 与 `_next/`），供收尾对比。

## 2. 认证组件拍平与归属收敛

- [x] 2.1 用 `git mv` 把 `features/auth/components/{brand,fields,forms}/` 下的 9 个组件移到 `features/auth/components/`；更新 `app/(auth)/layout.tsx`、`login/page.tsx`、`register/page.tsx` 与组件内部 `./`/`../` 相对 import；验证 `pnpm --filter frontend check-types` 通过且三个角色目录不再存在。
- [x] 2.2 统一 `features/auth/` 内部相对 import：forms 对 API 改用 `../api/auth-api`、`../api/session-storage`（并保持其余 `../hooks/*`、`../lib/*`、`./字段`），确认 `features/auth` 源码内不再出现 `@/features/auth/` 别名；验证 `check-types` 通过且 `grep` 无命中。
- [x] 2.3 收敛记住邮箱与常量归属：`features/auth/lib/remembered-email.ts` 导出 `REMEMBERED_EMAIL_KEY`、`readRememberedEmail`、`saveRememberedEmail`、`clearRememberedEmail`；`use-remembered-email.ts` 改用这些函数且不再直接读写 `localStorage`；`auth-constants.ts` 移除 `REMEMBERED_EMAIL_KEY` 与 `STEP_INDEX_WIDTH`，后者移到 `login-brand-panel.tsx` 作为局部常量；更新 `login.test.tsx`、`register.test.tsx`、`use-remembered-email.test.tsx` 的 import；验证 `pnpm --filter frontend test` 通过且行覆盖率 ≥ 95%，`vi.mock("@/features/auth/api/auth-api")` 仍命中新的相对 import（若未命中，改为对应相对 mock 路径并验证同一用例通过）。
- [x] 2.4 更新 `apps/frontend/README.md` 与 `apps/frontend/AGENTS.md` 中认证组件路径（平铺）、`remembered-email`/`auth-constants` 与 feature 内相对 import 的说明；验证文档提到的每个认证路径都存在，且两份文档不再出现 `components/brand`、`components/fields`、`components/forms`。

## 3. 全局组件拍平与 ClickSparkLayer

- [x] 3.1 用 `git mv` 把 `src/components/layout/app-titlebar.tsx` 与 `src/components/controls/{locale-toggle,theme-toggle}.tsx` 移到 `src/components/`；更新 `app-titlebar.tsx` 为 `./locale-toggle`、`./theme-toggle`，更新 `app/layout.tsx` 的 `@/components/app-titlebar`；验证 `check-types` 通过且 `components/layout`、`components/controls` 不再存在。
- [x] 3.2 用 `git mv` 把 `src/providers/click-spark-provider.tsx` 移到 `src/components/click-spark-layer.tsx`，导出改为 `ClickSparkLayer`、props 类型改为 `ClickSparkLayerProps`；更新 `app/layout.tsx`（保持根布局嵌套顺序与 `layer="front"` 行为），把 `__tests__/click-spark-provider.test.tsx` 改名为 `click-spark-layer.test.tsx` 并更新 import/describe；验证 `src/providers/` 只剩 `locale-provider.tsx` 与 `theme-provider.tsx`，且 `pnpm --filter frontend test` 通过。
- [x] 3.3 更新 `app-titlebar.test.tsx` 的 import 与 `vi.mock`，以及 `locale-toggle.test.tsx`、`theme-toggle.test.tsx`、`locale-switch.test.tsx`、`register-locale.test.tsx`、`login-brand-panel.test.tsx` 的组件 import；验证全量 `pnpm --filter frontend test` 通过且行覆盖率 ≥ 95%。
- [x] 3.4 更新 `apps/frontend/README.md` 目录树（组件平铺、`providers/` 只留两个 Provider、`click-spark-layer`、补 `__tests__/`、`src/hooks/` 标注按需创建）、`apps/frontend/AGENTS.md` 全局组件/Provider/ClickSpark 条目与索引、`doc/ui-design.md` 的 `app-titlebar.tsx` 链接；验证文档中的路径都存在且无 `components/layout`、`components/controls`、`click-spark-provider` 残留。

## 4. 配置单入口

- [x] 4.1 合并 `src/config/env.ts` 与 `src/config/app.ts` 为 `src/config/index.ts`，保留 `NEXT_PUBLIC_BFF_URL` 字面量与 `APP_VERSION`；更新 `src/lib/bff-client.ts` 与 `features/auth/components/login-brand-panel.tsx` 改用 `@/config`；更新 `next.config.ts` 注释中的 `src/config/env.ts` 路径；验证 `check-types`、`test` 与 `build` 通过且 `@/config` 在 tsc、Vitest、Next 均能解析。
- [x] 4.2 更新 `apps/frontend/README.md`、`apps/frontend/AGENTS.md` 中的配置条目为 `src/config/index.ts`；验证 `grep` 不再命中 `config/env`、`config/app`（归档与 CHANGELOG 除外）。

## 5. 依赖边界自动检查

- [x] 5.1 在 `apps/frontend/__tests__/source-scan.ts` 导出 `readSources()`（递归收集 `src/**/*.{ts,tsx}` 并去注释，返回 `{ file, source }`），让 `findOffenders` 复用同一实现；验证 `no-arbitrary-px.test.ts` 与 `no-hardcoded-copy.test.ts` 仍通过。
- [x] 5.2 新增 `apps/frontend/__tests__/layer-boundaries.test.ts`：提取 `from`、副作用 import 与动态 import，解析 `@/` 别名与相对路径；断言 app 可引用任意层，feature 只能引用本域与 shared 且 feature 内不得用 `@/features/**`、相对 import 不得越出本域，shared 不得引用 features/app，跨 feature 禁止；忽略 `@workspace/*`、第三方包与解析到 `src/` 外的相对路径。测试内含合成违规样例覆盖每条规则，并断言真实 `src/` 违规为空；验证 `pnpm --filter frontend test` 通过。
- [x] 5.3 在 `apps/frontend/README.md` 与 `apps/frontend/AGENTS.md` 记录 `layer-boundaries.test.ts` 的职责与检查命令；验证 `pnpm --filter frontend test` 收集到该测试且 `pnpm exec openspec validate --all --strict` 通过。
- [x] 5.4 在 `apps/frontend/README.md` 与 `apps/frontend/AGENTS.md` 写明组件按引用范围放置与目录细化规则：单页/单流程私有放 `features/<domain>/<页面或流程>/`，同域多页共用留 `features/<domain>/components/`，跨域/根布局共用提升 `src/components/`，无业务原语留 `packages/ui/`；目录超过约 7–10 个文件或出现第二个页面/流程时按页面/流程拆，不按视觉角色拆；附未来用例域示例；验证文档表述与 delta spec 一致且示例路径无矛盾。
- [x] 5.5 在 `apps/frontend/AGENTS.md` 更新 `src/hooks/`、`src/config/index.ts` 与目录入口索引是否与最终目录一致；验证文档所有路径存在，且 `CLAUDE.md` 仍只有 `@AGENTS.md`。

## 6. 集成验证

- [x] 6.1 运行 `pnpm --filter frontend check-types`、`pnpm --filter frontend test`（行覆盖率 ≥ 95%）、`pnpm --filter frontend lint`、`pnpm --filter frontend format`、`pnpm --filter frontend build`，全部退出 0；对比 `out/` 清单，确认 `/login/`、`/register/`、`/workspace/`、根页、404 与 `_next/` 路径与基线一致。
- [x] 6.2 运行 `pnpm knip`、`pnpm sherif` 与 `pnpm exec openspec validate --all --strict`，全部通过；确认没有新增依赖或 lockfile 变化。
- [x] 6.3 在全仓库（排除 `openspec/changes/archive`、CHANGELOG、缓存与产物目录）搜索 `components/layout`、`components/controls`、`components/brand`、`components/fields`、`components/forms`、`click-spark-provider`、`config/env`、`config/app`，确认没有残留引用。

## Workflow follow-up

- 评审与验证完成后归档本变更。
- 归档后确认 `frontend-components` 主规格已合并本变更的 4 条 MODIFIED requirement。
