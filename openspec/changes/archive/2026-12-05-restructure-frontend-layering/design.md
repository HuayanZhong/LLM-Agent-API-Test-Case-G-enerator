# Design

## Context

动机见 [proposal.md](proposal.md) 的 Why。当前结构的关键事实：

```text
apps/frontend/src/                      31 个源文件，26 个测试
├── app/
│   ├── (auth)/
│   │   ├── _components/{brand,forms,fields}
│   │   ├── _hooks/
│   │   ├── _lib/
│   │   ├── layout.tsx
│   │   └── {login,register}/page.tsx   # 各 17 行，薄服务端页
│   ├── workspace/page.tsx              # 100 行，会话状态机内联
│   ├── layout.tsx
│   └── page.tsx
├── features/auth/{auth-api,session-storage}.ts
├── components/{layout,controls}
├── lib/spark-color.ts
├── types/global.d.ts
└── i18n.d.ts
```

约束：

- Next.js 16 App Router，`output: "export"` + `trailingSlash: true`；不能使用 Server Actions、cookies、动态 Route Handler 或服务端取数。
- 登录/注册页是服务端组件，表单是 `"use client"`；移动文件必须保持各自的 client 边界。
- Vitest 5，行覆盖率门槛 95%；`__tests__/**/*.test.{ts,tsx}` 是当前 include。
- `@/*` 映射 `src/*`；`@workspace/ui/*` 另有别名。
- `packages/ui`、`components.json` aliases、BFF 契约与静态导出配置不在本次范围。
- `openspec/specs/frontend-components/spec.md` 当前把“Provider 在 `components/layout`”“认证组件在 `app/(auth)/_components`”写成 requirement；本次必须修改该能力，否则主规格会与代码冲突。

参考结论（详见提案讨论）：

- Next.js 官方对目录组织不持立场，`app/` 是 URL 树，colocation 与 `_folder` 都合法。
- 真实 Next.js 项目（dub、Cal.com、Vercel Commerce、Papermark）都把 `app/` 限制在路由入口层，领域实现放在 `app/` 之外。
- bulletproof-react 的 `features/<feature>/{api,components,hooks,stores,types,utils}` 与 BFF 的 `modules/<module>/{controllers,services,...}` 同构；单向依赖 `shared → features → app`；当前 master 已放弃 barrel，按文件直导入。
- FSD 严格六层对 31 个源文件过重，主要收益是依赖规则；本次借用“单向依赖 + 领域聚合”，不引入 `entities/widgets`。

## Goals / Non-Goals

**Goals:**

- 认证域只有一个归属：请求、组件、hook、校验、常量都在 `features/auth/`。
- `app/` 只做路由装配；工作台不再内联会话状态机。
- Provider 与窗口 chrome 分开，依赖方向成为 DAG。
- BFF 地址与请求客户端集中，后续业务 API 直接复用。
- 行为、URL、静态导出产物、文案键与 BFF 契约不变。

**Non-Goals:**

- 不引入 FSD 的 `entities/`、`widgets/`、`_app/_pages` 重命名或公共 API 层。
- 不创建 `features/workspace`；当前工作台只有会话门禁，等工作台出现真实业务域后再建。
- 不迁移测试文件到 `src/`，不重排 `__tests__/`（只更新 import 与 mock 路径）。
- 不重构 `LocaleProvider` 的路由标题映射；不新增工作台 metadata 或文案。
- 不改 `packages/ui`、`components.json` aliases、BFF、桌面壳或 Next 配置。
- 不新增依赖，不新增 workspace 包。

## Decisions

### 1. feature 切片 + 薄 app

目标结构：

```text
apps/frontend/src/
├── app/                                # 只做路由装配
│   ├── (auth)/
│   │   ├── layout.tsx                  # 组合 features/auth 的品牌栏
│   │   ├── login/page.tsx              # metadata + <LoginForm />
│   │   └── register/page.tsx           # metadata + <RegisterForm />
│   ├── workspace/page.tsx              # 薄壳：useSession + 三种视图
│   ├── layout.tsx                      # providers + titlebar + Toaster
│   └── page.tsx
├── features/
│   └── auth/
│       ├── api/
│       │   ├── auth-api.ts
│       │   └── session-storage.ts
│       ├── components/
│       │   ├── brand/
│       │   ├── forms/
│       │   └── fields/
│       ├── hooks/
│       │   ├── use-auth-error-message.ts
│       │   ├── use-auth-field-errors.ts
│       │   ├── use-remembered-email.ts
│       │   └── use-session.ts
│       └── lib/
│           ├── auth-constants.ts
│           └── validate-auth.ts
├── components/                         # 跨 feature 共享 UI
│   ├── layout/app-titlebar.tsx
│   └── controls/
├── providers/                          # 全局上下文
│   ├── theme-provider.tsx
│   ├── locale-provider.tsx
│   └── click-spark-provider.tsx
├── config/
│   ├── env.ts                          # BFF_URL
│   └── app.ts                          # APP_VERSION
├── lib/
│   ├── bff-client.ts                   # 单例 ky 实例
│   └── spark-color.ts
├── hooks/                              # 预留：跨 feature hooks（按需创建）
└── types/
    ├── global.d.ts
    └── i18n.d.ts
```

规则：

- `app → features → shared`；`features` 不 import `app`；`shared` 不 import `features` 或 `app`。
- `features` 之间默认不互相 import；需要组合时在 `app/` 的路由或布局里完成，或把真正通用的部分提升到共享层。
- `app/` 只放 `page.tsx`、`layout.tsx`、`metadata` 和极薄 JSX 组合；领域状态机、请求编排、可复用业务组件放 feature。
- feature 子目录按需出现，不要求每个 feature 同构。
- 不强制 `index.ts` barrel。目录即边界；如果将来需要公共出口，只用显式命名导出，不用 `export *`。理由：bulletproof-react 当前 master 已因 tree-shaking 与性能问题放弃 barrel；本项目规模也不需要额外一层入口。

**未采用：**

- **路由就近（方案 B）**：`app/(auth)/_components/_hooks/_lib` 保持不动，只抽 `useSession`。改动最小，也符合 Next 官方 colocation；但认证 UI 与认证 API 仍分属两棵树，未来跨多路由的业务域会继续散落。适合只想冻结现状的场景。
- **FSD（方案 C）**：`app/pages/widgets/features/entities/shared` 严格分层。概念完整，但 31 个文件要加 6–8 个公共 API、把路由页改成 re-export 壳、引入 `_app/_pages` 双命名；主要是改名和加门禁，不是解决当前结构问题。等团队变大或页面复用明显增加再评估。

### 2. 认证组件与逻辑整体迁入 `features/auth`

迁移映射：

| 旧路径 | 新路径 |
| --- | --- |
| `src/app/(auth)/_components/brand/*` | `src/features/auth/components/brand/*` |
| `src/app/(auth)/_components/forms/*` | `src/features/auth/components/forms/*` |
| `src/app/(auth)/_components/fields/*` | `src/features/auth/components/fields/*` |
| `src/app/(auth)/_hooks/*` | `src/features/auth/hooks/*` |
| `src/app/(auth)/_lib/*` | `src/features/auth/lib/*` |
| `src/features/auth/auth-api.ts` | `src/features/auth/api/auth-api.ts` |
| `src/features/auth/session-storage.ts` | `src/features/auth/api/session-storage.ts` |
| `src/components/layout/{theme,locale,click-spark}-provider.tsx` | `src/providers/*` |
| `src/i18n.d.ts` | `src/types/i18n.d.ts` |
| `src/components/layout/app-titlebar.tsx` | 不变 |
| `src/components/controls/*` | 不变 |
| `src/lib/spark-color.ts` | 不变 |
| `src/types/global.d.ts` | 不变 |

迁移后：

- `app/(auth)/layout.tsx` 从 `@/features/auth/components/brand/*` 组合品牌栏。
- `login/page.tsx` / `register/page.tsx` 仍导出 metadata，只把表单 import 改为 `@/features/auth/components/forms/*`。
- 表单内部使用相对 import：字段 `../fields/*`，hook `../../hooks/*`，校验/常量 `../../lib/*`，API `../../api/*`。
- `features/auth/api/auth-api.ts` 只依赖 `@workspace/request`、`@workspace/types` 与 `@/lib/bff-client`。
- 测试文件保持在 `__tests__/`，只把 import 与 `vi.mock` 从 `@/app/(auth)/_components/...`、`@/app/(auth)/_hooks/...`、`@/app/(auth)/_lib/...`、`@/features/auth/auth-api` 改为新路径。

### 3. Provider 放共享层，而不是 `app/`

`src/providers/` 放 `ThemeProvider`、`LocaleProvider`、`ClickSparkProvider`；`src/app/layout.tsx` 负责组合它们。`components/controls/locale-toggle.tsx` 从 `@/providers/locale-provider` 读取 `useLocalePreference`。

理由：`controls/` 是共享 UI，需要语言上下文 hook。如果 Provider 放在 `app/`（bulletproof-react 当前示例的 `app/provider.tsx`），`components/controls → app` 就会形成反向依赖；放在 `providers/` 后，依赖方向是 `app → components → providers`，没有环。当前 `components/layout ↔ controls` 的双向依赖也随之消失。

不改变行为：三个 Provider 仍是各自文件的 client 组件，挂载顺序与根布局结构不变。

### 4. 配置与请求客户端集中

新增：

```ts
// src/config/env.ts
// NEXT_PUBLIC_* 必须在前端源码里以字面量出现，Next 才会在构建时内联。
export const BFF_URL = process.env.NEXT_PUBLIC_BFF_URL ?? "http://127.0.0.1:4000"
```

```ts
// src/config/app.ts
import packageJson from "../../package.json"

export const APP_VERSION = packageJson.version
```

```ts
// src/lib/bff-client.ts
import { createBrowserRequestClient } from "@workspace/request"

import { BFF_URL } from "@/config/env"

// 认证与后续业务请求共用一个实例；ky 实例本身无状态，可安全复用。
export const bffClient = createBrowserRequestClient({
  baseURL: BFF_URL,
  retry: 0,
  cache: "no-store",
})
```

`features/auth/api/auth-api.ts` 改为 `bffClient.post/get(...)`，删除每次调用新建 `client()` 的函数。`createBrowserRequestClient` 的默认超时仍是 10s；`retry: 0`、`cache: "no-store"` 与原实现一致，因此行为不变。`login-brand-panel.tsx` 改为从 `@/config/app` 读取 `APP_VERSION`，不再写五级相对路径 import `package.json`。

`next.config.ts` 在构建期校验原始 `NEXT_PUBLIC_BFF_URL`：Next 在求值配置前加载 `.env*`，生产构建要求合法 URL，开发允许缺省。校验使用 `@workspace/config` 的 `parseEnv` 与 `z.url()`，只在 Node 侧运行，不进入客户端 bundle；`src/config/env.ts` 仍只导出常量，不引入 zod。

**未采用：**

- 在 `lib/bff-client.ts` 里直接读 `process.env`：`packages/request/CLAUDE.md` 明确要求 env 在前端代码里字面量引用；把读取留在 `config/env.ts` 更符合该边界。
- 把 `@workspace/config` 引入 `src/config/env.ts`：该模块会进入客户端 bundle，zod 与解析器会为一个已经内联的地址增加体积。改为在 `next.config.ts` 的 Node 构建期使用 `@workspace/config`，浏览器侧只保留常量导出。

### 5. 会话状态机抽成 hook

`src/features/auth/hooks/use-session.ts` 承接原 `workspace/page.tsx` 的状态与副作用：

- `view: loading | failed | ready` 状态；
- 读取 `readSessionId()`，缺失或 401 时清凭证并 `router.replace("/login/")`；
- 非 401 故障保留凭证，暴露重试；
- `AbortController` 在卸载/重试时取消旧请求；
- `logout` 的同步锁、失败状态与成功后的清理/跳转。

`workspace/page.tsx` 保留 `"use client"`、三种视图的 JSX 与 `useSession()` 调用；不再持有 `useEffect`/`useRef` 状态机。这样页面仍是路由组合层，未来第二个受保护路由可以复用同一个 hook。

本次不把 workspace 页改成服务端组件，也不新增 workspace metadata：静态 metadata 需要新的工作台标题/描述文案，属于用户可见变化，留到单独变更。

### 6. 类型与共享 hooks 落点

- `src/i18n.d.ts` 移到 `src/types/i18n.d.ts`，与 `global.d.ts` 同一落点；next-intl 的 `AppConfig` 扩充是全局声明，路径不影响类型合并。
- `src/hooks/` 作为跨 feature hooks 的预留目录，按需创建；`components.json` 的 `hooks: "@/hooks"` 保持不变。本次不创建空目录，也不改 alias。
- `src/lib/spark-color.ts` 不动；它是跨 feature 的纯逻辑。

### 7. 测试与文档

- 测试文件不移动，只更新 import 与 `vi.mock` 路径；`vitest.config.ts` 的 `include`、`setupFiles`、覆盖率配置不变。
- `source-scan` 递归扫描 `src/`，新目录自动覆盖；`no-arbitrary-px` 与 `no-hardcoded-copy` 不需要改规则。
- 文档同步：`apps/frontend/README.md` 目录树、`CLAUDE.md` 目录入口与规则、`AGENTS.md` 组件分层行、根 `AGENTS.md`、`doc/architecture/current.md` 关键代码链接、`openspec/config.yaml` 的当前状态描述。
- `frontend-components` 主规格的 Purpose 已按目标结构更新；delta spec 负责修改/新增 requirements。

### 8. 依赖规则如何落地

本次先把规则写进规格与文档，靠评审执行。Oxlint 当前没有与 `import/no-restricted-paths` 等价的边界配置；引入新 lint 插件或 Steiger 属于额外工具变更，留到后续。测试侧可以用一个轻量源码扫描守卫（读取 import 路径，断言 `features` 不出现 `@/app`、`shared` 不出现 `@/features`）作为后续增强；本次不新增，避免扩大范围。

## Risks / Trade-offs

| 风险 | 缓解 |
| --- | --- |
| 移动文件时漏改 import 或 `vi.mock` 路径 | 用 `git mv` 分批移动；每批后跑 `pnpm --filter frontend check-types` 与 `test`；TypeScript 与 Vitest 会暴露漏网路径 |
| 移动改变 `"use client"` 边界 | 只移动文件，不合并/拆分模块；每个文件保留原指令；登录/注册页仍是服务端组件，表单仍是 client 组件 |
| 静态导出路径或行为变化 | 不移动 `app/**/page.tsx`、`layout.tsx`；构建后检查 `out/` 的 login、register、workspace、404 与 `_next/` |
| 新增 `config`/`lib` 模块拉低覆盖率 | `auth-api` 测试会执行共享 client 与 config；如覆盖率下降，补最小单元测试，不降低门槛 |
| `NEXT_PUBLIC_BFF_URL` 内联失效 | 字面量只放在 `src/config/env.ts`；`lib/bff-client.ts` 通过导入读取，不把 `process.env` 移进 `packages/request` |
| `package.json` JSON import 在 tsc/Next 下不可用 | 现有 `login-brand-panel.tsx` 已经 import JSON，说明 `resolveJsonModule` 可用；迁移后由 `config/app.ts` 统一导入 |
| `frontend-components` 主规格与实现脱节 | delta spec 覆盖三条 MODIFIED 与三条 ADDED requirement；归档前跑 `openspec validate --all --strict` |
| 测试目录仍然平铺 | 明确列为非目标；等业务域稳定后单独做测试分组，避免本次同时移动源文件与测试文件 |

## Migration Plan

1. **基线**：记录 `pnpm --filter frontend test` 与 `build` 结果，保存 `out/` 路由清单。
2. **认证切片**：`git mv` 认证组件、hooks、lib、API 到 `features/auth/*`；改 import；跑 `check-types` 与 `test`。
3. **共享层**：迁移 Provider 到 `providers/`；新增 `config/` 与 `lib/bff-client.ts`；改根布局、controls 与 auth-api；跑 `check-types` 与 `test`。
4. **会话 hook**：抽 `use-session.ts`；改 workspace 页；跑 workspace 相关测试。
5. **类型与测试**：移动 `i18n.d.ts`；更新全部测试 import/mock；跑 `test` 与覆盖率。
6. **文档与规格**：同步 README/CLAUDE/AGENTS/current.md/openspec context；确认 delta spec 与实现一致。
7. **验收**：`check-types`、`test`、`lint`、`format`、`build`、`knip`、`sherif`、`openspec validate --all --strict`；对比 `out/` 清单与基线。

回滚：本次是纯目录与 import 重构，回滚对应提交即可；没有数据迁移或运行时状态变更。
