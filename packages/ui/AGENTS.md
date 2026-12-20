# AGENTS.md

`packages/ui` 的包级规则，Claude Code 与 Codex 共用这一份正文；同目录 `CLAUDE.md` 只有一行 `@AGENTS.md`。项目级规则见 [../../AGENTS.md](../../AGENTS.md)。

## 本包职责

`@workspace/ui`：shadcn / ReactBits 组件、`cn()`、Tailwind v4 样式与主题变量。只发源码，由 Next 转译。

## 目录与入口

- 组件：`src/components/`；工具：`src/lib/utils.ts`；样式：`src/styles/globals.css`。
- `package.json` 的 `exports` 决定外部可引用的路径；新增顶层目录必须补 export。
- `components.json` 的 aliases 全部指向 `@workspace/ui/*`。

## 本包约束

- 组件只用 CLI 安装：在仓库根执行 `pnpm dlx shadcn@latest add <component> -c apps/frontend`；不要手工新建 `src/components/*` 冒充 registry 组件。
- ReactBits 组件走自定义 registry：`pnpm dlx shadcn@latest add @react-bits/<Name>-TS-TW -c apps/frontend`。其条目类型是 `registry:component`，CLI 会落盘到 `apps/frontend/src/components/`；共享组件再移到本包 `src/components/`，现有 `./components/*` 导出已覆盖，不要改 registry 内部逻辑，只补必要的 TypeScript 严格模式修复。
- 不要把页面、路由、业务逻辑放进本包；这些属于 `apps/frontend`。
- `globals.css` 的 `@source` 相对于样式表解析：`../../../../apps/frontend/src/**/*.{ts,tsx}` 与 `../**/*.{ts,tsx}`；改了前端目录要同步。
- 颜色用语义 token；不要在组件里写死 `bg-blue-500` 之类的原始颜色。
- 字体分四个系统栈：`--font-sans` 正文、`--font-title` 中文题头（等线 Light）、`--font-label` 拉丁眉标与编号（Bahnschrift）、`--font-mono` 状态与版本（Cascadia Mono）；全部为系统字体，不引入 webfont。
- 大屏统一用根字号缩放：`globals.css` 的 `--app-font-scale: clamp(16px, 1vw, 20px)` 设在 `html` 上，所有 rem 尺寸随之等比放大；不要在组件里逐档写 `3xl:` 或 `min-[...]` 手动放大。
- CLI 组件里的固定 px 会丢缩放。已把 `checkbox.tsx` 的 `rounded-[4px]` 改成 `rounded-[calc(var(--radius)*0.4)]`（默认字号下仍是 4px，但会随根字号放大）；这是对 registry 的唯一尺寸类改动，升级组件时复查。`button.tsx` 的 `text-[0.8rem]` 已是 rem，`dropdown-menu.tsx` 的 `min-w-[96px]` 未被使用且属 registry 原样，暂不改。
- Toast 用 shadcn `sonner` 组件：`Toaster` 由应用布局挂载，业务侧直接 `import { toast } from "sonner"`；组件保持 CLI 默认，类型由默认图标区分，不做图标、颜色条或 `richColors` 覆盖。
- `cn` 来自 `cn` 包，不要再引入 `clsx` + `tailwind-merge`；`src/lib/utils.ts` 只做 re-export。
- 不引入 `dist` / 构建脚本；Next 通过 `transpilePackages: ["@workspace/ui"]` 直接编译源码。
- `hooks/` 目录按需创建；`exports` 里已预留 `./hooks/*`。

## 第三方渲染源码

LeiBox 官方注册表安装的源码在 `src/components/liquid-glass/`，像素开关下载包在 `src/lib/pixel-toggle/`。来源、许可状态与改动清单见目录内 SOURCE.md。它们使用原始像素坐标与色板，不按应用侧 rem / 文案规则批量改写。为了保留可升级的原版文件，这三个第三方目录（含同目录的 `glass-select.tsx` 与 `theme-turn.ts`）在 Oxc、Knip 和 jsdom 覆盖率中按目录整体豁免；`tsc --noEmit` 覆盖全部文件，两个适配文件保持严格类型检查，文件级 ts-nocheck 仅用于渲染器。改动这些内核后必须在浏览器验证 WebGL 和回退、拖拽、键盘、主题与减少动态效果。

## Storybook

- 命令：`pnpm --filter @workspace/ui storybook`（6006，启动后手动打开页面）、`pnpm --filter @workspace/ui build-storybook`、`pnpm --filter @workspace/ui test:storybook`（浏览器组件测试，首次运行前执行 `pnpm exec playwright install chromium`）。Storybook 11 默认不自动打开浏览器，也不恢复旧版 `--no-open` 参数。
- story 放 `stories/`，不要放回 `src/`；`src/` 只保留会被 app 引用的发布源码。
- 用 CSF 3：`Meta` / `StoryObj` / `export default meta`。export 标识符保持英文（`Primary`），展示名与 docs 描述用中文（`name: "主要"`、`parameters.docs.description`）。
- stories 的 Tailwind 扫描由 `.storybook/storybook.css` 的 `@source "../stories/**/*.{ts,tsx}"` 负责；不要把这条塞进 `globals.css`，否则 app 构建也会扫 story。
- MCP 端点 `http://127.0.0.1:6006/mcp`，只在 Storybook dev 运行时可用；工具集含 `docs-list`、`docs-show`、`stories-preview`、`review-create` 与 `run-story-tests`（注册 addon-vitest 后由 addon-mcp 暴露）。`review-create` 只更新当前预览的审查状态，不写项目文件；CLI 操作示例用 `storybook tools` / `storybook skills`，不要用旧版 `storybook ai`。
- jsdom 单元测试：`pnpm --filter @workspace/ui test`（`vitest run --project unit --coverage --coverage.thresholds.lines=95`）、`pnpm --filter @workspace/ui test:watch`；测试放 `__tests__/`，`src/` 只留发布源码。
- Storybook 浏览器测试：`pnpm --filter @workspace/ui test:storybook`（`vitest run --project storybook`，Playwright Chromium）；首次运行前执行 `pnpm exec playwright install chromium`，官方 CDN 不可达时用 `PLAYWRIGHT_DOWNLOAD_HOST=https://cdn.npmmirror.com/binaries/playwright`。
- 两个 project 共用 `vitest.config.ts`，覆盖率门槛只在 `test` 脚本；Storybook 测试由 `@storybook/addon-vitest` 提供，它与 `storybook` 精确锁步（catalog 固定 11.0.7），升级时同组更新。
- Test 工作流的独立 `storybook` job 运行浏览器测试；根 `pnpm test` 的范围不变。涉及转场或 Shadow DOM 的回归使用真实内核，不以应用单测的替身作为交互验收。
- `src/components` 下每个组件都必须有同名 `stories/<name>.stories.tsx`；`__tests__/story-coverage.test.ts` 负责校验，新增组件时同时补同名 story。
- 浅色 `--destructive` 比 shadcn 默认深一档（`oklch(0.547 0.224 28.5)`），保证 10% tint 上的文字 ≥ 4.5:1；不要直接改回默认值。
- dropdown 示例用 `modal={false}`，避免 Radix modal 在打开时给 `storybook-root` 加 `aria-hidden` 而触发 axe 的 `aria-hidden-focus`。
- Lint / format：`pnpm --filter @workspace/ui lint` / `format`，配置用根 `.oxlintrc.json` / `.oxfmtrc.json`；Next.js 规则不适用于本包，已在配置里 override。

## 测试

- 配置：`vitest.config.ts` 继承 `@workspace/vitest-config/react`，路径别名用 Vite 8 原生 `resolve.tsconfigPaths`；`unit`（jsdom，`__tests__/**`，`__tests__/setup.ts`）与 `storybook`（`storybookTest` + Playwright chromium，stories 作为测试）两个 project。
- 目录：`__tests__/**/*.test.{ts,tsx}`；纯逻辑用 `.test.ts`，组件渲染用 `.test.tsx`；setup 在 `__tests__/setup.ts`（引入 jest-dom 并显式 `afterEach(cleanup)`）。
- 覆盖率：只卡行覆盖率 95%，`coverage.include` 覆盖 `src` 下全部 ts/tsx；报告在 `coverage/`。门槛由 `test` 脚本传 `--coverage.thresholds.lines=95`（包内移除共享 profile 的 `thresholds`），避免 `test:storybook --coverage` 被 story 覆盖率拉低而失败。例外：`src/components/click-spark.tsx`、`src/components/scanner.tsx`（CLI 拉入的第三方 canvas / WebGL 动效实现，jsdom 不可测）与 `src/components/dropdown-menu.tsx`（CLI 拉入的 Radix 组合原语，本包只做 re-export）已在 `coverage.exclude` 中排除行覆盖率；三者都有 story，由浏览器 project 实际渲染与交互。
- 组件测试直接 import `@workspace/ui/components/*`，走包 `exports` 或 tsconfig paths，不要复制组件到测试目录。

## 改动前读什么

- shadcn 安装与 alias：[../../apps/frontend/AGENTS.md](../../apps/frontend/AGENTS.md)
- 样式与组件规则：[包内 shadcn 规则](.claude/skills/shadcn/rules/)（styling、composition、forms、icons）
- 文档同步：[../../.claude/rules/doc-sync.md](../../.claude/rules/doc-sync.md)
- 注释规则：[../../.claude/rules/code-comments.md](../../.claude/rules/code-comments.md)

## 验证

- `pnpm --filter frontend build` 退出码 0（本包没有独立 build 脚本）。
- `pnpm --filter @workspace/ui test` 用例通过，行覆盖率 ≥ 95%；`test:storybook` 通过（首次前已执行 `pnpm exec playwright install chromium`）；`check-types` 退出码 0。
- 新增组件后，从 `apps/frontend` 的页面 import 一次，确认路径与类型解析正常。
- 改 story 或样式后：6006 页面正常渲染，明暗主题可切换；`build-storybook` 退出码 0。
- MCP 改动后：`tools/list` 含 `docs-list` / `docs-show` / `stories-preview` / `run-story-tests`。

## 入口与索引

- 本包说明：[README.md](README.md)
- Storybook：`pnpm --filter @workspace/ui storybook`（6006，启动后手动打开）；MCP 端点 `http://127.0.0.1:6006/mcp` 仅 dev 时可用
- 前端应用：[../../apps/frontend/AGENTS.md](../../apps/frontend/AGENTS.md)
- 根规则：[../../AGENTS.md](../../AGENTS.md)
- 项目工作流：[OpenSpec 索引](../../openspec/README.md)
