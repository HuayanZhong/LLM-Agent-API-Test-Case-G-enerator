# Proposal

## Why

`restructure-frontend-layering` 已把前端收成 `app → features → shared` 的单向依赖，但组件仍按视觉角色多下拆了一层：`features/auth/components/{brand,forms,fields}` 用 3 个子目录装 9 个文件，`src/components/{layout,controls}` 用 2 个子目录装 3 个文件，`src/config` 用 2 个文件装 6 行，`providers/` 里还混着不提供 context 的点击火花适配器。对照常见的 feature-based 目录（`app/` 只做路由、`features/<domain>/{api,components,hooks,lib}`、共享层平铺），这些角色子目录在规模还小时只增加路径深度、相对 import 和「组件一层一层」的观感。接入用例生成、执行、报告与知识库前，把骨架收成可直接复制的模板，并把依赖规则从人工评审变成自动检查。

## What Changes

- 认证组件拍平：`features/auth/components/{brand,fields,forms}/` 的 9 个组件移到 `features/auth/components/`，保留自描述文件名。
- 全局组件拍平：`src/components/{layout,controls}/` 的 3 个组件移到 `src/components/`；`src/providers/click-spark-provider.tsx` 移到 `src/components/click-spark-layer.tsx` 并改名为 `ClickSparkLayer`，`providers/` 只留 `ThemeProvider` 与 `LocaleProvider`。
- 配置单入口：`src/config/env.ts` 与 `src/config/app.ts` 合并为 `src/config/index.ts`，继续导出 `BFF_URL` 与 `APP_VERSION`。
- 归属收敛：记住邮箱的读取、保存、清除与存储键集中到 `features/auth/lib/remembered-email.ts`，hook 不再直接读写 `localStorage`；`STEP_INDEX_WIDTH` 从 `auth-constants.ts` 移到 `login-brand-panel.tsx`；`features/auth` 内部统一用相对 import（含 API），跨层仍用 `@/`。
- 新增 `__tests__/layer-boundaries.test.ts`，扫描源码 import 并校验 `app → features → shared` 与跨 feature 隔离；`click-spark-provider.test.tsx` 随组件改名。
- 新增目录增长规则：按页面/流程/子域细化，不按视觉角色细化；页面私有组件放 `features/<domain>/<页面或流程>/`，同域多页面共用留 `features/<domain>/components/`，跨域或根布局共用才提升到 `src/components/`，无业务原语留 `packages/ui/`。
- 同步 `frontend-components` 规格、`apps/frontend/README.md`、`apps/frontend/AGENTS.md`、`doc/ui-design.md` 与 `next.config.ts` 注释。
- 不改 URL、静态导出产物、认证行为、文案键、`packages/ui`、`components.json` 或依赖。

## Capabilities

### New Capabilities

无。

### Modified Capabilities

- `frontend-components`: 以两条新的平铺要求取代原“全局组件按职责分层”“认证私有组件按域分组”；新增“组件按引用范围放置”“目录细化按页面与流程”两条要求；修改“共享层与依赖方向”补充自动边界检查、“请求与配置集中”改为配置单入口。

## Impact

- `apps/frontend/src/components/`、`src/providers/`、`src/config/`、`src/features/auth/{components,lib,hooks}/` 与相关 import。
- `apps/frontend/__tests__/`：更新组件与常量 import、`vi.mock` 路径；新增边界扫描测试；`click-spark-provider.test.tsx` 改名为 `click-spark-layer.test.tsx`。
- 文档与规格：`openspec/specs/frontend-components/spec.md`（经本变更 delta）、`apps/frontend/README.md`、`apps/frontend/AGENTS.md`、`doc/ui-design.md`、`apps/frontend/next.config.ts`。
- 依赖、BFF、桌面壳、静态导出配置：无变化。
