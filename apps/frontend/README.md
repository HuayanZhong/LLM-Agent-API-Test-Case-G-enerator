# apps/frontend

桌面端前端骨架：Next.js 16（App Router）+ React 19 + Tailwind v4 + shadcn/ui。

## 职责

- 承载页面、布局与 app 级 block：当前 `/` 客户端跳转 `/login/`；`/login/` 接入 BFF，`/workspace/` 支持会话恢复和退出，`/register/` 支持邮箱验证码注册。
- 界面支持中英双语：文案来自 `@workspace/i18n`；语言与主题切换位于全局窗口标题栏，排在系统窗口按钮左侧；语言偏好保存在本地存储，URL 不变。
- 通过 `@workspace/ui` 引用共享组件与全局样式，表单级提示使用 `sonner` Toast。
- 开发态监听 3000，`pnpm dev` 时与 BFF（4000）、backend（5000）一起启动；生产态由 `apps/desktop` 托管静态导出。

## 运行

在仓库根目录执行：

```bash
pnpm --filter frontend dev     # next dev -p 3000
pnpm --filter frontend build   # next build，产出 out/
pnpm --filter frontend check-types  # next typegen 后运行 tsc --noEmit
pnpm --filter frontend lint    # oxlint .，根配置
pnpm --filter frontend format  # oxfmt --check .，根配置
```

`check-types` 会先执行 `next typegen`，该命令加载生产阶段的 `next.config.ts`，因此需要合法的 `NEXT_PUBLIC_BFF_URL`：本地可放在 `apps/frontend/.env.production`，或临时执行 `NEXT_PUBLIC_BFF_URL=http://127.0.0.1:4000 pnpm --filter frontend check-types`。`next-env.d.ts` 由 Next 生成并被 Git 忽略，不要提交。

`build` 使用 `output: "export"`，产物是 `apps/frontend/out/` 静态文件；`next start` 与静态导出不兼容，已从脚本移除。生产桌面端由 `apps/desktop` 通过 `app://` 协议加载这些文件。

Next 原生加载 `apps/frontend/.env.development` / `.env.production`；只有 `NEXT_PUBLIC_` 前缀会进入浏览器。变量声明以根 `.env.example` 为准。认证使用 `NEXT_PUBLIC_BFF_URL`，默认 `http://127.0.0.1:4000`。开发浏览器使用 `http://localhost:3000`，打包 Electron 从 `app://bundle` 访问，BFF 需单独启动。

登录与注册按 BFF 的公开错误码和校验字段选择本地化提示。旧版响应或遇到未知错误码时，表单沿用 HTTP 状态回退。[BFF HTTP 契约](../bff/README.md)

## 目录

```text
apps/frontend/
+-- .env.development         # 开发值，Next 自动加载（gitignored）
+-- .env.production          # 生产构建值，Next 自动加载（gitignored）
+-- __tests__/               # 平铺测试、setup 与 source-scan 辅助
+-- src/
|   +-- app/                 # App Router：layout.tsx、page.tsx（跳转 /login/）、(auth)/
|   |   +-- (auth)/          # 认证路由组：layout.tsx、login/page.tsx、register/page.tsx
|   |   +-- workspace/      # 工作台视图；会话恢复/退出在 features/auth/hooks/use-session.ts
|   +-- features/auth/      # 认证垂直切片：api/、components/（9 个组件平铺）、hooks/、lib/
|   +-- components/          # 全局壳组件平铺：app-titlebar、click-spark-layer、locale-toggle、theme-toggle
|   +-- providers/           # 只放上下文 Provider：theme-provider、locale-provider
|   +-- config/              # 构建期配置：index.ts（BFF 地址、应用版本）
|   +-- lib/                 # 共享逻辑：bff-client.ts（BFF 请求单例）、spark-color.ts
|   +-- hooks/               # 按需创建：跨 feature hooks（当前无此目录）
|   +-- types/
|   |   +-- global.d.ts      # 前端侧 Window.desktop（可选，契约来自 @workspace/types）
|   |   +-- i18n.d.ts        # next-intl 的 AppConfig 类型扩充
+-- components.json          # shadcn 配置：ui 指向 @workspace/ui；registries 含 @react-bits
+-- next.config.ts           # output: "export"；transpilePackages；构建期校验 NEXT_PUBLIC_BFF_URL
+-- out/                     # next build 的静态导出产物（gitignored）
+-- postcss.config.mjs       # re-export @workspace/ui/postcss.config
+-- tsconfig.json            # @/* -> ./src/*；@workspace/ui/* -> ../../packages/ui/src/*
+-- AGENTS.md                # 索引 + Next 16 托管块
```

## 依赖与边界

- 依赖版本统一走 `pnpm-workspace.yaml` 的 `frontend` catalog；`typescript`、`@types/node` 走 `tooling`；国际化使用 `next-intl`，文案与语言配置来自 `@workspace/i18n`。桌面桥接类型来自 `@workspace/types`（devDependency，只用 `import type`），浏览器预览下 `Window.desktop` 不存在；构建期配置校验使用 `@workspace/config`。
- 用户可见文案只能来自 `@workspace/i18n`，组件里不再写中文或英文字面量；校验函数返回错误键，由展示层用 `t()` 解析。
- 语言切换是纯客户端行为：不启用 `[locale]` 路由、middleware 或 proxy，URL 与静态导出路径保持不变；偏好存 `interface-test-agent:locale`。
- UI 组件、`cn()` 与 Tailwind 主题都在 `packages/ui`，本包不放 `components/ui`。
- 新增 shadcn 组件必须在仓库根执行 `pnpm dlx shadcn@latest add <component> -c apps/frontend`。
- 静态导出不支持 SSR、动态 Route Handler、Server Actions、cookies、rewrites / redirects / headers、proxy、ISR、默认图片优化与无 `generateStaticParams` 的动态路由；需要这些能力时应先和桌面托管方案一起评估。
- 登录通过 `src/lib/bff-client.ts` 的共享客户端调用 BFF；BFF 地址来自 `src/config/index.ts`（构建期读取 `NEXT_PUBLIC_BFF_URL`）。生产构建在 `next.config.ts` 用 `@workspace/config` 校验该变量，缺少或非法时构建失败。当前窗口在 `sessionStorage` 保存不透明会话 ID。BFF 返回 401 时清除 ID 并回到登录页。首次申请验证码需要邮箱和密码；已确认邮箱重复注册时提示去登录；已收到验证码时，可用邮箱和验证码继续注册。验证成功后保存会话并直接进入工作台。
- 工作台页只组合三种视图；会话恢复、401 清理、失败重试与退出在 `src/features/auth/hooks/use-session.ts`。
- 认证代码放在 `src/features/auth/components/`（平铺）、`hooks/`、`lib/` 与 `api/`；`app/(auth)` 只保留布局与页面，路由组目录不参与 URL。feature 内部用相对 import（含 `../api/*`），跨层用 `@/`；记住邮箱的读取、保存、清除与存储键集中在 `src/features/auth/lib/remembered-email.ts`，`auth-constants.ts` 只放密码长度、验证码长度与冷却秒数。跨页面复用的组件才放 `src/components`（平铺，不按 `layout/`、`controls/` 建角色子目录）；`src/providers/` 只放上下文 Provider。
- 语言与主题入口由全局标题栏 `src/components/app-titlebar.tsx` 提供：固定在窗口顶部、透明融入背景、不显示标题或图标，右侧为系统窗口按钮留位；控件容器取消拖拽，保证可点击。`ThemeProvider` 不再注册全局键盘快捷键。
- 全局点击火花：根 layout 挂 `ClickSparkLayer`（`src/components/click-spark-layer.tsx`），组件本体是 CLI 拉入的 `@workspace/ui/components/click-spark`（canvas 渲染）。火花颜色经 `src/lib/spark-color.ts` 把 `--primary` / `--foreground` 令牌解析成 rgb 色值并随主题切换跟随；默认参数在适配层集中定义（sparkCount=9、duration=350、spring 缓动、star 形等），调用方可整体覆盖。
- 组件按引用范围放置：单页/单流程私有的容器与组件放 `features/<domain>/<页面或流程>/`，`app/` 路由页只做装配；同域多个页面共用的留 `features/<domain>/components/`；跨域或根布局共用的提升到 `src/components/`；无业务 UI 原语留在 `packages/ui/`。单个组件目录超过约 7–10 个文件或出现第二个独立页面/流程时按页面/流程拆，不按 `brand/`、`fields/`、`forms/`、`layout/`、`controls/` 等视觉角色拆；例如以后用例生成域的列表页可放 `features/cases/case-list/`（页面容器与私有组件），域内多页面共用件留在 `features/cases/components/`，`app/cases/page.tsx` 只导入页面容器。
- 测试在 `__tests__/`，覆盖登录、注册、验证码冷却、记住邮箱、主题切换、语言切换与持久化、标题栏、布局与根路径跳转；`layer-boundaries.test.ts` 扫描 `src/` 的 import，校验 `app → features → shared` 单向依赖、跨 feature 隔离与 feature 内相对 import，随 `pnpm --filter frontend test` 运行；组件测试用 `test-utils` 的 `renderWithIntl` 提供文案上下文。Electron 桌面壳在 `apps/desktop`，本包不直接依赖 Electron。

## 相关文档

- 包级 AI 规则：[AGENTS.md](AGENTS.md)
- 跨工具入口：[AGENTS.md](AGENTS.md)
- 项目总览：[../../README.md](../../README.md)
- 共享 UI 包：[../../packages/ui/README.md](../../packages/ui/README.md)
- 共享文案包：[../../packages/i18n/README.md](../../packages/i18n/README.md)
