# Design

## Context

当前骨架来自 `2026-12-05-restructure-frontend-layering`：`app/` 只做路由装配，业务域按 `features/<domain>/` 聚合，共享层分 `components/`、`providers/`、`config/`、`lib/`、`hooks/`、`types/`，依赖方向 `app → features → shared`。实测 `apps/frontend/src` 有 36 个 TS/TSX 文件、2,022 行，分布在 21 个子目录；其中 17 个目录直接含源码，多个目录只有 1–2 个文件；`__tests__/` 有 26 个平铺文件（23 个测试 + 3 个辅助文件）。依赖方向本身没有反向边或跨 feature 边。

通用做法对比：

- **Next.js 官方**：框架对目录组织不持立场，只规定 `app/` 的路由约定，并在 `node_modules/next/dist/docs/app/getting-started/project-structure.md` 列出三类常见策略——共享目录放在 `app/` 外、放在 `app/` 根下、按 feature 或路由就近拆分。本项目采用第一类，并利用 `(auth)` 路由组与私有目录约定之外的外置 feature 切片，方向合理。
- **Feature-based（bulletproof-react 一类）**：`app/` 只做路由；`features/<domain>/{api,components,hooks,lib,types}` 聚合业务实现；共享层 `components/hooks/lib/types` 平铺；依赖单向 `app → features → shared`，feature 之间不互相 import。这是中小型 Next.js 应用最常见的分层方式，`components/` 内不再按 `layout` / `controls` 这类视觉角色分目录，除非规模需要。
- **Feature-Sliced Design（FSD）**：`app → pages → widgets → features → entities → shared` 六层加公共 API（`index.ts`）。规则最严，但当前 36 个源文件的规模引入 6 层公共出口、双命名和门禁成本远大于收益；上轮设计已排除。

现状里真正偏离“常见 feature-based 目录”的是两处视觉角色子目录和几处名实不符，不是依赖方向本身。约束保持不变：静态导出、`app/` 下的 Next 路由文件约定、client/server 边界、95% 行覆盖率、不新增依赖、Oxlint 无路径边界规则、测试继续放在根 `__tests__/`。

## Goals / Non-Goals

**Goals:**

- 把组件目录深度收回到 feature-based 常规：`src/components/` 与 `features/auth/components/` 平铺，减少 5 个子目录与一层路径。
- 页面增长有明确落点：组件按引用范围定位置，目录变多时按页面、流程或子域细化，不回到视觉角色目录。
- `providers/` 名副其实：只保留真正的 React 上下文 Provider；不提供 context 的全站包装器移到 `components/` 并改为准确命名。
- 同一类代码只有一个归属：配置单入口、记住邮箱存储收成一个模块、视觉常量回到品牌组件、feature 内部统一相对 import。
- 规则可自动检查：`__tests__/layer-boundaries.test.ts` 校验依赖方向与 feature 内 import 约定。
- 用户可见行为、URL、静态导出产物与文案键不变。

**Non-Goals:**

- 不改 `features/auth/{api,hooks,lib}` 的子目录形态；不创建 `features/workspace`。
- 不为当前认证域预建页面子目录；用例生成、执行、报告与知识库出现真实页面时再按页面/流程规则创建。
- 不重排 `__tests__/`（只改名 `click-spark-provider.test.tsx`）；不改变 `vitest.config.ts` 的收集与覆盖率规则。
- 不把 `LocaleProvider` 的路由标题映射外移（上轮已列为后续变更）；不重构 `LocaleProvider` 行为。
- 不动 `packages/ui` 的平铺 CLI 边界、`components.json` aliases、Storybook 或共享包文档。
- 不引入 FSD、barrel 公共出口、Steiger 或 Oxlint 路径插件；不修改 BFF、桌面壳与依赖。

## Decisions

### 1. 保持 `app → features → shared`，只平铺组件目录

与常见 feature-based 目录对齐，不退回路由就近方案（会让认证 UI 与认证请求重新分属 `app/(auth)/_*` 与 `features/auth` 两棵树），也不上 FSD。

`features/auth/components/` 的 9 个组件与 `src/components/` 的 3 个组件直接平铺，文件名已经能区分用途（`login-form`、`email-field`、`product-masthead`、`app-titlebar`、`locale-toggle` 等）。角色子目录在文件数少时只增加路径深度与父级相对 import：当前 `components/` 内共有 16 处 `../../` / `../` import，拍平后大部分变成 `./` 或 `../`。

何时重新建子目录与页面增长规则：单个组件目录超过约 7–10 个文件，或出现第二个独立页面/流程时，按页面、流程或子域拆子目录，而不是按 `brand/fields/forms` 或 `layout/controls` 这类视觉角色拆。组件按引用范围定位置：

- 仅单个页面/流程使用 → `features/<domain>/<页面或流程>/`（页面容器与该页私有组件放一起），`app/` 路由页只 import 容器并装配；
- 同域多个页面共用 → `features/<domain>/components/`；
- 跨域或根布局共用 → `src/components/`；
- 无业务 UI 原语 → `packages/ui/src/components/`。

未来用例生成域的示例：

```text
app/cases/page.tsx              → features/cases/case-list/case-list-page.tsx
app/cases/[id]/page.tsx         → features/cases/case-detail/...

features/cases/
├── api/  hooks/  lib/  components/   # 域内多页面共用
├── case-list/                        # 列表页：容器 + 本页私有组件
│   ├── case-list-page.tsx
│   ├── case-filter.tsx
│   └── case-table.tsx
└── case-detail/
    └── ...
```

这样页面增加时，查找路径是 URL → `app/` 路由 → 对应 `features/<domain>/<页面>/`，不会把页面组件堆回一个 `components/`。规格以「组件按引用范围放置」「目录细化按页面与流程」两条要求约束该规则。

### 2. `providers/` 只放上下文 Provider

`ThemeProvider`（包装 next-themes）与 `LocaleProvider`（自建 `LocaleContext` + next-intl）是真正的上下文 Provider；`click-spark-provider.tsx` 没有 `createContext`，只做默认参数、主题色监听与渲染适配。将它移到 `src/components/click-spark-layer.tsx`，组件改名 `ClickSparkLayer`、props 类型改名 `ClickSparkLayerProps`；根布局中的嵌套位置与 `layer="front"` 等行为不变。

考虑过的替代：留在 `providers/` 并只改文档把该目录解释为“根级包装器集合”；或在 `src/` 下新增 `effects/` / `wrappers/` 目录。前者让目录名继续误导，后者为单个文件再开一层，均不采用。主题切换控件直接读 `next-themes`、语言切换控件经 `providers/locale-provider` 读上下文，这一现状保留；`components/` 依赖 `providers/` 的单向边由边界测试保证。

### 3. 配置合并为 `src/config/index.ts`

`env.ts`（2 行）与 `app.ts`（4 行）合并为单入口，继续导出 `BFF_URL` 与 `APP_VERSION`；`process.env.NEXT_PUBLIC_BFF_URL` 字面量仍留在该文件中以便 Next 构建期内联，`package.json` 导入仍集中在这里，组件不直接 import 包根 JSON。消费方改为 `@/config`（`tsconfig` 的 `@/* → ./src/*` 与 bundler 解析支持目录 index；若工具链任一环节不解析，退回显式 `@/config/index` 并在实现时记录）。不把配置合并进 `lib/`，保持“构建期配置”与“运行工具”的语义分开。

### 4. 存储与常量归属收敛

- `features/auth/lib/remembered-email.ts` 从“只有 save 的 6 行模块”扩为完整的本地存储模块：导出 `REMEMBERED_EMAIL_KEY`、`readRememberedEmail`、`saveRememberedEmail`、`clearRememberedEmail`。`use-remembered-email.ts` 使用这些函数，不再直接碰 `localStorage`；`register-form.tsx` 的保存行为不变。`REMEMBERED_EMAIL_KEY` 从 `auth-constants.ts` 移出，测试改从新模块导入。
- `session-storage.ts` 继续留在 `api/`：它保存的是 BFF 会话凭证，属于请求边界；`remembered-email` 是表单本地偏好，属于 `lib/`。两者都成为自包含的读/写/清除模块，落点差异按职责划分并写入 README。
- `STEP_INDEX_WIDTH` 只有 `login-brand-panel.tsx` 使用，移到该文件作为局部常量；`auth-constants.ts` 只保留密码长度、验证码长度、冷却秒数等认证规则常量。

### 5. Feature 内部统一相对 import

`features/auth` 内部（`components/`、`hooks/`、`lib/`、`api/` 之间）统一使用相对路径：forms 引用字段用 `./email-field`，引用 hook/lib/api 用 `../hooks/*`、`../lib/*`、`../api/*`；`app/` 与共享层引用 feature 时仍用 `@/features/auth/...` 别名。当前 forms 对 API 用 `@/features/auth/api/*`、对其余用 `../../` 的两套写法就是上轮重排的遗留漂移。

测试保留 `@/` 别名调用 `vi.mock("@/features/auth/api/auth-api")`：Vite 会把别名与源码中的相对路径解析到同一个模块 ID，mock 应继续命中；实现时用现有登录/注册/工作区测试验证，若任一路由未命中，再把对应 mock 路径改成与源码一致的相对路径（不改变测试意图）。

### 6. 依赖边界自动检查

新增 `__tests__/layer-boundaries.test.ts`，沿用 `no-arbitrary-px` / `no-hardcoded-copy` 的源码扫描方式，不引入解析依赖：

- 在 `source-scan.ts` 增加导出 `readSources()`（递归收集 `src/**/*.{ts,tsx}` 并去注释，返回 `{ file, source }`），`findOffenders` 复用它，保持现有扫描测试行为不变。
- 用正则提取 `from "..."`、副作用 `import "..."` 与动态 `import("...")` 说明符；只处理以 `@/` 或 `.` 开头的 specifier，解析为相对 `src/` 的路径（`@/x` → `x`；相对路径按文件目录规范化）。解析后落在 `src/` 外的相对导入（如 `config/index.ts` 的 `../../package.json`）与 `@workspace/*`、第三方包忽略。
- 分层判断：首段 `app` → app；首段 `features` → `features/<domain>`；其余 → shared。
- 规则：app 可引用任意层；feature 只能引用本域与 shared，且 feature 内文件不得使用 `@/features/**` 别名、相对导入必须解析在本域内；shared 只能引用 shared。违规输出 `file`、specifier 与原因。

替代方案：在 Oxlint 引入路径限制插件或 Steiger。两者都要新增依赖或配置面，上轮设计已留作后续；一个约百行的测试与现有扫描守卫同构，足够覆盖当前四个目录层的规则。

### 7. 目标目录骨架

```text
apps/frontend/src/
├── app/                              # 路由装配，不变
│   ├── (auth)/
│   │   ├── layout.tsx
│   │   ├── login/page.tsx
│   │   └── register/page.tsx
│   ├── workspace/page.tsx
│   ├── layout.tsx
│   └── page.tsx
├── features/
│   └── auth/
│       ├── api/                      # auth-api.ts、session-storage.ts
│       ├── components/               # 9 个认证组件平铺
│       │   ├── code-field.tsx
│       │   ├── email-field.tsx
│       │   ├── login-brand-panel.tsx
│       │   ├── login-form.tsx
│       │   ├── password-field.tsx
│       │   ├── product-mark.tsx
│       │   ├── product-masthead.tsx
│       │   ├── register-form.tsx
│       │   └── scanner-backdrop.tsx
│       ├── hooks/                    # 4 个认证 hooks
│       └── lib/                      # auth-constants.ts、remembered-email.ts、validate-auth.ts
├── components/                       # 全局壳组件平铺
│   ├── app-titlebar.tsx
│   ├── click-spark-layer.tsx         # 原 providers/click-spark-provider.tsx
│   ├── locale-toggle.tsx
│   └── theme-toggle.tsx
├── providers/                        # 只放上下文 Provider
│   ├── locale-provider.tsx
│   └── theme-provider.tsx
├── config/
│   └── index.ts                      # BFF_URL、APP_VERSION
├── lib/
│   ├── bff-client.ts
│   └── spark-color.ts
└── types/
    ├── global.d.ts
    └── i18n.d.ts
```

结果：源文件 36 → 35（配置合并少 1 个），子目录 21 → 16（去掉 3 个认证角色目录与 2 个全局角色目录），直接含源码的目录 17 → 14；`src/hooks/` 继续作为跨 feature hooks 的预留别名落点，不创建空目录。`__tests__/` 保持平铺（只把 `click-spark-provider.test.tsx` 改名为 `click-spark-layer.test.tsx`），README 目录树补上该目录。

### 8. 文档与测试同步

- `openspec/specs/frontend-components/spec.md` 通过本变更 delta 修改四条 requirement（全局组件、认证组件、共享层与依赖方向、请求与配置集中）；其余条目不涉及行为或结构变化。
- 更新 `apps/frontend/README.md`（目录树、组件/Provider/配置/存储/import 说明、补 `__tests__/`、组件按引用范围放置与按页面/流程细化规则）、`apps/frontend/AGENTS.md`（路径、常量与存储说明、目录增长规则、入口索引）、`doc/ui-design.md` 的标题栏链接、`next.config.ts` 注释中的 `src/config/env.ts`。
- 测试只更新 import、`vi.mock` 路径与 `click-spark` 用例名；`auth-constants` 的 `CODE_RESEND_SECONDS` 仍由现有测试覆盖。

## Risks / Trade-offs

- 移动文件漏改 import 或 mock → `git mv` 分批移动，每批跑 `check-types` 与 `test`，最后全仓 grep 旧路径残留。
- 相对 import 后 `vi.mock("@/features/auth/api/auth-api")` 未命中 → 现有登录、注册、工作区、语言切换测试会直接失败；按第 5 条回退为对应相对 mock 路径并记录。
- `@/config` 解析在 tsc / Vitest / Next 某一环失败 → 显式使用 `@/config/index`；仍失败则保留 `env.ts`/`app.ts` 并把该决策回写到变更记录。
- 拍平后认证组件目录未来变大 → 超过约 7–10 个文件或出现多消费方时按领域概念再分组，规格允许在“规模或复用需要”时建子目录。
- 边界测试误报包根 JSON、第三方包或动态 import → 只解析 `@/` 与相对说明符，忽略解析到 `src/` 外的路径；测试失败信息带 file 与 specifier 便于排查。
- 行为回归风险 → 纯搬移与重命名，不改变组件 props、状态机、文案键与根布局顺序；用 `out/` 路由清单对比与全量测试兜底。

## Migration Plan

1. 基线：记录 `pnpm --filter frontend check-types`、`test`、`build` 结果与 `out/` 路由清单。
2. 认证组件拍平与归属收敛：移动 9 个组件，统一 feature 内相对 import，整理 `remembered-email.ts` 与 `STEP_INDEX_WIDTH`，更新测试；跑 `check-types` 与 `test`。
3. 全局组件拍平与 `ClickSparkLayer`：移动 3 个组件与点击火花适配器并改名，更新 app 布局与测试；跑 `check-types` 与 `test`。
4. 配置单入口：合并 `src/config/index.ts`，更新消费方与 `next.config.ts` 注释；跑 `check-types`、`test`。
5. 边界守卫：扩展 `source-scan.ts`，新增 `layer-boundaries.test.ts`；跑 `test`。
6. 文档与规格同步后运行 `pnpm exec openspec validate --all --strict`、`lint`、`format`、`build`、`knip`、`sherif`，并核对 `out/` 清单。

回滚：本变更只有文件移动、重命名、import 调整与文档同步，无数据与运行时状态变化；回滚对应提交即可。
