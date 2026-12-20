# AGENTS.md

`apps/frontend` 的包级规则，Claude Code 与 Codex 共用这一份正文；同目录 `CLAUDE.md` 只有一行 `@AGENTS.md`。项目级规则见 [../../AGENTS.md](../../AGENTS.md)。

## 本包职责

Next.js 16 App Router 前端骨架：页面、布局、app 级 block 与中英双语界面。共享 UI 与样式在 `packages/ui`，文案与语言配置在 `packages/i18n`。

## 命令与端口

```bash
pnpm --filter frontend dev     # 3000
pnpm --filter frontend build   # next build + 静态段文件名兼容，产出 out/
pnpm --filter frontend test    # vitest run --coverage，行覆盖率 ≥ 95%
pnpm --filter frontend test:watch
pnpm --filter frontend lint    # oxlint .，根配置
pnpm --filter frontend format  # oxfmt --check .，根配置
```

`next start` 已移除：`output: "export"` 下没有 Next 运行时服务，生产桌面端由 `apps/desktop` 通过 `app://` 托管 `out/`。

`build` 在 Next 导出后运行 `scripts/normalize-static-segments.mjs`，兼容 Next 16.5.3 在 Windows 上错误嵌套的 RSC 段文件名；保留原文件，目标冲突则失败，已正确导出的平面文件不变。上游修复导出分隔符后移除兼容步骤。

## 目录与入口

- 页面：`src/app/layout.tsx`、`src/app/page.tsx`（客户端跳转 `/login/`，跳转前保留标题栏拖拽占位）、`src/app/not-found.tsx`（未知地址 404 页，挂 `AppTitlebar` 与返回登录入口）、`src/app/(auth)/login/page.tsx`、`src/app/(auth)/register/page.tsx`、`src/app/workspace/page.tsx`（会话门禁 + `Suspense` 装配）。
- 认证布局：`src/app/(auth)/layout.tsx`（品牌栏、移动端标识与全局标题栏 `AppTitlebar`）；路由组目录带括号，不进入 URL。根布局保留 Provider、`ClickSparkLayer` 与 `Toaster`，不挂标题栏。根布局的 Toaster 让认证反馈跨路由保留。
- 认证代码：`src/features/auth/`（`api/` 请求与会话存储、`components/` 9 个组件平铺、`hooks/`、`lib/` 常量、校验与邮箱存储）；`app/(auth)` 只保留 `layout.tsx` 与 `login` / `register` 页面；feature 内部用相对 import，跨层用 `@/`。
- 工作台代码：`src/features/workspace/lib/`（`navigation.ts` 页面清单、分组、查询参数解析与 `buildWorkspaceHref`；`sample-spaces.ts` 三个示例空间、临时空间类型与默认值）与 `src/features/workspace/shell/`（`workspace-page.tsx` 容器、`workspace-topbar.tsx`、`space-switcher.tsx`、`create-space-form.tsx`、`test-path.tsx`、`workspace-sidebar.tsx`、`placeholder-view.tsx` 含加载/失败视图）。`features/workspace` 不 import `features/auth`：`useSession` 留在 `app/workspace/page.tsx`，以 props 传入外壳。临时空间仅保存在当前外壳状态中，刷新或退出后清空，失效 ID 显示回落提示。空间 ID 与页面只从 `/workspace/?space=<id>&page=<page>` 读取，未知值渲染时回落首个示例空间与 `overview`，不主动改写地址；静态导出下读取 `useSearchParams` 的容器必须位于 `<Suspense>` 内。
- 全局 app 级组件：`src/components/` 平铺放 `app-titlebar.tsx`、`click-spark-layer.tsx`、`locale-toggle.tsx`、`theme-toggle.tsx`；`src/providers/` 只放上下文 Provider（`theme-provider.tsx`、`locale-provider.tsx`），不提供 context 的包装器放 `components/`；全局纯逻辑 `src/lib/spark-color.ts`；`@/*` 指向 `./src/*`。
- 配置与请求：`src/config/index.ts` 导出 `BFF_URL` 与 `APP_VERSION`；业务请求统一用 `src/lib/bff-client.ts` 的 `bffClient`，不要在调用点新建 ky 实例或直接读 `NEXT_PUBLIC_*`。生产构建在 `next.config.ts` 用 `@workspace/config` 校验 `NEXT_PUBLIC_BFF_URL`；该校验只在 Node 侧运行，不进入客户端 bundle。`src/hooks/` 是跨 feature hooks 的预留落点（按需创建，当前无此目录），对齐 `components.json` 的 `hooks` alias。
- 桌面桥接类型：`src/types/global.d.ts` 声明可选的 `Window.desktop`，契约来自 `@workspace/types`（devDependencies，只用 `import type`）；浏览器预览下没有该对象，调用必须可选链。
- `@workspace/types` 只发类型，不进入 `next.config.ts` 的 `transpilePackages`；若未来出现运行时值，先另立变更评估构建方案。
- 国际化：`src/types/i18n.d.ts` 给 next-intl 的 `AppConfig` 扩充 `Locale` 与 `Messages`；文案目录与语言配置在 `@workspace/i18n`；`src/providers/locale-provider.tsx` 负责偏好读取、`<html lang>`、标题与描述同步，`src/components/locale-toggle.tsx` 是标题栏中的语言选择入口（使用上游 GlassSelect，行为由 UI SDK 提供）。
- 字段文案与错误翻译：`src/features/auth/hooks/use-auth-error-message.ts` 把校验键翻译成当前语言；`src/features/auth/components/product-masthead.tsx` 是左栏与移动端共用的产品标识。
- 全局标题栏（认证页与 404 页）：`src/components/app-titlebar.tsx` 由 `(auth)` 布局与 `app/not-found.tsx` 挂载，固定在窗口顶部，透明融入页面背景，不显示标题或图标；整条 `-webkit-app-region: drag`，共享 `TitlebarControls` 在 Windows 桌面壳右侧以 `mr-36` 为系统窗口按钮留位，浏览器以 `mr-3` 靠右排列，切换控件的容器与按钮自身都必须是 `no-drag`；玻璃与像素控件的上游源码放在共享 UI 的 liquid-glass 和 pixel-toggle 目录，globals.css 只适配布局，来源说明见对应 SOURCE.md。像素日夜切换保留减少动效和卸载清理。控件高度固定 `--app-titlebar-control-size`（32px），不随根字号缩放，避免大屏时撑满标题栏。
- 工作台顶栏：`features/workspace/shell/workspace-topbar.tsx` 在正常文档流里占据同一标题栏区域（`h-(--app-titlebar-height)`、整条 `drag`、右侧复用 `TitlebarControls`），左段宽 `w-58` 与侧栏同底色放空间切换和新建入口，右段放 `LocaleToggle` / `ThemeToggle` 并同样调用 `window.desktop?.setTitleBarTheme?.()`；加载/失败态也渲染顶栏，但不显示导航。工作台不显示产品名、产品图标或自绘窗口按钮。
- 工作台视觉沿用认证页“复验台账”语法：页面标题 `font-title`、分组标题与眉标 `font-label tracking-widest`、状态与编号 `font-mono`、发丝线 `h-px`、选中项 `sidebar-accent`。概览把登录页四步展开为六个可选择的阶段，复核与重放单独展开，节点仅提供说明与关联页面导航，其他占位页通过 `workspace.placeholder` 解释用途并标注未接入，不放虚构记录或业务按钮。页面切换保留外壳，只复位内容滚动位置，首次进入动效遵循 `motion-safe`。
- 全局点击火花：根 layout 的 `ClickSparkLayer`（`src/components/click-spark-layer.tsx`）包住全部页面；组件本体在 `@workspace/ui/components/click-spark`（CLI 拉入、canvas 渲染、jsdom 不可测，ui 包 coverage 已排除），火花颜色由 `src/lib/spark-color.ts` 解析主题令牌并随 `resolvedTheme` 跟随；默认参数集中在适配层，不要把动效调参散进页面。
- 左栏扫描线背景：组件本体在 `@workspace/ui/components/scanner`（ReactBits 自定义 registry 拉入、WebGL 渲染、jsdom 不可测，ui 包 coverage 已排除）；灰度配色、扫掠速度与低透明度集中在 `src/features/auth/components/scanner-backdrop.tsx`，不要在品牌栏里重复调参。
- 测试：`__tests__/**/*.test.{ts,tsx}`（Next 官方 Vitest 指南的 `__tests__` 约定；纯逻辑用 `.test.ts`，组件用 `.test.tsx`），setup 在 `__tests__/setup.ts`；`layer-boundaries.test.ts` 解析 `@/` 与相对 import，检查 `app → features → shared`、跨 feature 隔离与 feature 内相对 import，随 `pnpm --filter frontend test` 运行。
- 共享组件：`@workspace/ui/components/*`；`cn()` 在 `@workspace/ui/lib/utils`；表单级 Toast 用 `sonner`。

## 本包约束

- 新增 shadcn 组件时在仓库根执行 `pnpm dlx shadcn@latest add <component> -c apps/frontend`；UI 组件会写入 `packages/ui`，不要手动放到本包。
- 登录通过 BFF 建立会话；`src/app/workspace/page.tsx` 只组合会话门禁与外壳，会话确认、失败重试与退出在 `src/features/auth/hooks/use-session.ts`。认证请求与逻辑共用 `src/features/auth/`。注册首次发码校验邮箱与密码，验证只校验邮箱与八位验证码，允许刷新后继续验证。验证码和密码仅保留在表单内存。
- 认证专属组件、hook、纯函数、请求分别放 `src/features/auth/{components,hooks,lib,api}`；不要把这些塞回全局 `src/components` / `src/lib`。全局壳组件平铺放 `src/components/`，不按 `layout/`、`controls/` 等角色建子目录；上下文 Provider 放 `src/providers/`；`components/` 可以依赖 `providers/`，反向禁止。
- 组件按引用范围放置：单页/单流程私有放 `features/<domain>/<页面或流程>/`（`app/` 路由页只装配）；同域多页共用留 `features/<domain>/components/`；跨域或根布局共用提升 `src/components/`；无业务原语留 `packages/ui/`。单个组件目录超过约 7–10 个文件或出现第二个独立页面/流程时按页面/流程拆，不按 `brand/`、`fields/`、`forms/`、`layout/`、`controls/` 等视觉角色拆；例如用例域列表页放 `features/cases/case-list/`（页面容器与私有组件），域内共用件留在 `features/cases/components/`。
- 认证规则常量（密码长度、验证码长度、验证码冷却）集中在 `src/features/auth/lib/auth-constants.ts`；记住邮箱的读取、保存、清除与存储键在 `src/features/auth/lib/remembered-email.ts`；品牌栏编号宽度等纯视觉常量留在使用它的组件内。不要在组件里写裸数字或 `text-[10px]` 这类任意值类，尺寸优先用 Tailwind 的比例 / 间距 token。
- 源码里不写 px：根字号靠 `--app-font-scale` 缩放，只有 rem 尺寸跟着放大。发丝线用 `h-px`；`__tests__/no-arbitrary-px.test.ts` 会扫描 `src/` 并拦截任意 px。窗口标题栏高度是 OS chrome，例外放在 `packages/ui/src/styles/globals.css` 的 `--app-titlebar-height`，不要在组件里写 px。
- 记住邮箱只允许把邮箱写入 `interface-test-agent:last-email`，密码不得进入任何本地存储。
- 主题切换只通过标题栏里的可见按钮；不要在 `ThemeProvider` 或全局监听里恢复键盘快捷键，避免与输入框和桌面快捷键冲突。标题栏通过 `window.desktop?.setTitleBarTheme?.()` 同步系统按钮符号色，浏览器没有桌面桥时静默跳过。
- 表单级错误与成功提示用 `sonner` Toast；字段错误仍留在输入框下方，不要退回页面内 Alert 汇总。
- Radix Checkbox 依赖 `ResizeObserver`；`__tests__/setup.ts` 已补 polyfill，新增 Radix 组件时不要删除。
- `components.json` 的 `ui` / `utils` 必须保持指向 `@workspace/ui`；改 alias 会让 `add` 落错位置。
- `next.config.ts` 的 `transpilePackages` 包含只发源码的 `@workspace/ui`、`@workspace/i18n` 和 `@workspace/request`。
- 不要在 `src/app` 里直接改主题色；颜色用语义 token（`bg-background`、`text-muted-foreground` 等），主题变量在 `packages/ui/src/styles/globals.css`。
- 不使用 `next/font/google`；字体栈在 `globals.css` 的 `@theme inline` 里，避免构建时访问 Google Fonts。
- `AGENTS.md` 末尾由 Next 托管的规则块由 `next dev` 重写；我们的内容放在托管块上方，不要编辑托管块内部或改写其中的标记。
- `next-env.d.ts` 由 Next 生成且已加入 `.gitignore`，不要手改也不要提交；`check-types` 先跑 `next typegen`，需要合法的 `NEXT_PUBLIC_BFF_URL`（`apps/frontend/.env.production` 或命令环境）。
- 环境变量：`apps/frontend/.env.development` / `.env.production` 由 Next 原生加载，放 `NEXT_PUBLIC_*`；变量声明见根 `.env.example`，不要提交真实值。生产构建缺少或非法 `NEXT_PUBLIC_BFF_URL` 会因 `next.config.ts` 的 `@workspace/config` 校验失败。
- 测试配置继承 `@workspace/vitest-config/react`，用 `@vitejs/plugin-react` + Vite 8 原生 `resolve.tsconfigPaths`；`setupFiles` 指向 `__tests__/setup.ts`。
- 用户可见文案只能来自 `@workspace/i18n`；组件、Toast、`aria-label` 与 metadata 不得再写中英文字面量。新增文案先在 `zh-CN.json` 定键，再补 `en-US.json`。眉标、范围、版本前缀这类结构性标签同样走 `t()`。
- 页面 `metadata` 的标题与描述从 `messages[DEFAULT_LOCALE]` 取，不要在 `page.tsx` 里另写一份中文。
- 语言自身的显示名（`LOCALE_META` 的 `short` / `name`）来自 `@workspace/i18n`，不要写回组件常量。
- `__tests__/no-hardcoded-copy.test.ts` 会扫描 `src/` 并在注释外发现中文字面量时失败；新增页面不要绕过它。
- 校验函数只返回错误键（`AuthErrorKey`），不得返回中文或英文句子；插值参数（`min`、`length`、`seconds`）由展示层传给 `t()`。
- 语言切换是纯客户端行为：不启用 `[locale]` 路由、middleware 或 proxy，URL 与静态导出路径不变；偏好键固定 `interface-test-agent:locale`。
- `LocaleProvider` 首帧必须固定 `defaultLocale`，用 `useSyncExternalStore` 对齐本地存储；不要在渲染期或挂载 effect 里同步 setState，否则会 hydration mismatch 或覆盖已保存偏好。
- 组件测试用 `__tests__/test-utils.tsx` 的 `renderWithIntl`；需要切换语言或持久化的用例再用 `LocaleProvider`，并在测试文件内 mock `next/navigation` 的 `usePathname`。
- 覆盖率只卡行覆盖率 95%；`src/app/layout.tsx` 是 Next 根布局（html/body/metadata），已在 `coverage.exclude` 中排除；国际化新增的 Provider、切换组件与文案一致性用例同样计入覆盖率。
- Lint / format 用根 `.oxlintrc.json` / `.oxfmtrc.json`，本包只提供 `lint` / `format` 脚本；Next.js 规则只在本包生效，`packages/ui` 另有 override。
- Vitest 不支持 async Server Components；遇到 `async` 页面用 e2e，不要在 `__tests__` 里强行渲染。
- `next.config.ts` 的 `output: "export"`、`trailingSlash: true`、`images: { unoptimized: true }` 是桌面托管的前提，不要改回服务端模式。
- 静态导出不支持 SSR、动态 Route Handler、Server Actions、cookies、rewrites / redirects / headers、proxy、ISR、默认图片优化与无 `generateStaticParams` 的动态路由；需要这些能力时先走 OpenSpec 变更，不要只在 `next dev` 里验证。
- Electron 桌面壳在 `apps/desktop`；本包不直接 import Electron，页面只通过 HTTP / BFF 或 preload 暴露的接口与宿主交互。

## 改动前读什么

- 端口与全局命令：[../../README.md](../../README.md)
- 样式规范（字体、色彩、布局、品牌区、组件）：[../../doc/ui-design.md](../../doc/ui-design.md)
- shadcn 安装方式：[../../packages/ui/AGENTS.md](../../packages/ui/AGENTS.md)
- 共享文案包与语言边界：[../../packages/i18n/AGENTS.md](../../packages/i18n/AGENTS.md)
- 文档同步要求：[../../.claude/rules/doc-sync.md](../../.claude/rules/doc-sync.md)
- 注释规则：[../../.claude/rules/code-comments.md](../../.claude/rules/code-comments.md)

## 验证

- `pnpm --filter frontend dev` 后访问 `http://localhost:3000`，根路径跳转到 `/login/`；`/login/` 与 `/register/` 在 1024+ 为等宽双栏、768–1023 为窄双栏、<768 为单栏；全局根字号 `clamp(16px, 1vw, 20px)` 在 2560 下把 rem 尺寸放大 1.25 倍，页面无横向溢出。
- 改样式后确认 `.next` 产出的 CSS 同时包含 app 侧与 ui 侧类名。
- `pnpm --filter frontend test` 用例通过，行覆盖率 ≥ 95%；新增语言用例需覆盖切换、持久化、`<html lang>` 与标题同步。
- 语言切换后在浏览器中确认：中英文文案同时变化，表单已填值、记住邮箱与验证码冷却不被重置，URL 不变。
- 桌面壳中确认标题栏：窗口顶部无标题文字与图标，认证页左栏与右栏背景都透出且无接缝，工作台左段与侧栏同底色、右段与内容区背景一致；语言/主题钮可点击、不被系统按钮遮挡；切换深浅色后系统按钮符号色同步；拖拽区可移动窗口，双击可最大化。工作台在 1280×800 与 800×600 下：空间与页面切换更新查询参数、刷新与深链恢复、非法参数回落、导航溢出时可滚动且底部账号区可见。
- `pnpm --filter frontend check-types` 与 `pnpm --filter frontend build` 退出码 0。检查本包 `out/` 中的根页、登录页、注册页、工作台、`404.html` 与 `_next/`；工作台仍只有 `out/workspace/index.html` 一个静态路由。

## 入口与索引

- 本包说明：[README.md](README.md)
- 组件分层：`src/components`（全局壳组件平铺）、`src/providers`（上下文 Provider）；认证在 `src/features/auth/{api,components,hooks,lib}`（components 平铺），详见本文「目录与入口」节
- 共享 UI 包：[../../packages/ui/AGENTS.md](../../packages/ui/AGENTS.md)
- 共享文案包：[../../packages/i18n/AGENTS.md](../../packages/i18n/AGENTS.md)
- 根规则：[../../AGENTS.md](../../AGENTS.md)
- 项目工作流：[OpenSpec 索引](../../openspec/README.md)

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
