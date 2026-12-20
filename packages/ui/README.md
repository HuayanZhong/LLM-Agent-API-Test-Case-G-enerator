# packages/ui

共享 UI 包：`@workspace/ui`，承载 shadcn / ReactBits 组件、`cn()` 与 Tailwind v4 全局样式。

## 职责

- 提供可复用的 UI 组件与主题变量，供 `apps/frontend` 引用。
- 只发源码，不构建 `dist`；由 Next 的 `transpilePackages` 转译。
- 组件通过 shadcn CLI 安装（含 ReactBits 自定义 registry），保持 registry 原样，便于后续更新。
- ReactBits 条目类型是 `registry:component`，CLI 默认落到 `apps/frontend/src/components/`；共享组件安装后移到本包 `src/components/`，现有 `./components/*` 导出无需改动。

## 目录

```text
packages/ui/
+-- .storybook/
|   +-- main.ts            # React + Vite、addons、componentsManifest
|   +-- preview.tsx        # 导入 storybook.css、明暗主题
|   +-- storybook.css      # globals.css + stories 的 @source
+-- stories/
|   +-- alert.stories.tsx
|   +-- button.stories.tsx
|   +-- card.stories.tsx
|   +-- checkbox.stories.tsx
|   +-- input.stories.tsx
|   +-- textarea.stories.tsx
|   +-- input-otp.stories.tsx
|   +-- label.stories.tsx
|   +-- popover.stories.tsx
|   +-- sonner.stories.tsx
+-- src/
|   +-- components/        # button.tsx、card.tsx、input.tsx、textarea.tsx、input-otp.tsx、label.tsx、checkbox.tsx、alert.tsx、sonner.tsx、dropdown-menu.tsx、popover.tsx、scanner.tsx 等
|   +-- lib/utils.ts       # cn()，re-export 自 cn 包
|   +-- hooks/             # 按需创建；exports 已预留
|   +-- styles/globals.css # Tailwind v4 入口、主题变量、@source
+-- components.json        # shadcn 配置：aliases 全部指向 @workspace/ui/*
+-- postcss.config.mjs     # @tailwindcss/postcss
+-- package.json           # exports 映射与 Storybook 脚本
```

## 使用

在仓库根目录执行，UI 组件会写入本包：

```bash
pnpm dlx shadcn@latest add <component> -c apps/frontend
```

在代码中引用：

```tsx
import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"
import "@workspace/ui/globals.css"
```

## Storybook

```bash
pnpm --filter @workspace/ui storybook        # 启动后手动打开 http://127.0.0.1:6006
pnpm --filter @workspace/ui build-storybook  # 静态产物 storybook-static/
pnpm --filter @workspace/ui test:storybook   # stories 在 Playwright Chromium 中作为组件测试运行
pnpm --filter @workspace/ui lint             # oxlint .，根配置
pnpm --filter @workspace/ui format           # oxfmt --check .，根配置
```

- Storybook 11 使用 `@storybook/react-vite`，只读源码，不额外构建 UI 包；`storybook dev` 默认不自动打开浏览器，启动后手动访问 `http://127.0.0.1:6006`。
- story 放在 `stories/`，与发布源码 `src/` 分离；Tailwind 扫描由 `.storybook/storybook.css` 的 `@source` 负责。
- story 的 export 标识符保持英文（如 `Primary`），展示名与 docs 描述用中文（`name: "主要"`）。
- MCP 服务随 Storybook dev 启动，端点为 `http://127.0.0.1:6006/mcp`；仅 dev 运行时可连，工具集含 `docs-list`、`docs-show`、`stories-preview`、`review-create` 与 `run-story-tests`。`review-create` 只更新当前预览的审查状态，不写项目文件。

## 组件测试

```bash
pnpm --filter @workspace/ui test           # jsdom 单元测试 + 95% 行覆盖率
pnpm --filter @workspace/ui test:watch     # jsdom watch
pnpm --filter @workspace/ui test:storybook # stories 在 Playwright Chromium 中运行
```

首次运行 `test:storybook` 前执行 `pnpm exec playwright install chromium`；官方 CDN 不可达时可加 `PLAYWRIGHT_DOWNLOAD_HOST=https://cdn.npmmirror.com/binaries/playwright` 走镜像。Vitest 拆成 `unit` 与 `storybook` 两个 project，根 `pnpm test` 只跑 `unit`，不启动浏览器。

Test 工作流通过独立的 `storybook` job 安装 Chromium（含 Linux 系统依赖）并运行浏览器测试，失败会使该 job 失败。玻璃控件 story 使用真实 Shadow DOM 与主题光带验证连续键盘切换、焦点恢复、WebGL 不可用时的 Canvas 回退及卸载后的 GPU 上下文释放与重新挂载；ClickSpark story 固定复现帧时间早于点击时间的情况并检查画布清理。弹层关闭断言在真实展开动画结束后执行，不依赖固定延时或失败重试。

`@storybook/addon-vitest` 同时把可访问性检查与覆盖率接入测试面板。当前全部 stories 的 a11y 检查为 0 条违规：此前 5 条告警通过把浅色 `--destructive` 加深到 `oklch(0.547 0.224 28.5)`（10% tint 上 ≥ 4.5:1）并给 InputOTP story 补 `aria-label` 解决。dropdown 示例使用 `modal={false}`，避免 Radix modal 给 `storybook-root` 加 `aria-hidden` 后被 axe 判为 `aria-hidden-focus`。

`src/components` 下每个组件都必须有同名 `stories/<name>.stories.tsx`；`__tests__/story-coverage.test.ts` 会检查并在缺失时失败。

## 依赖与边界

- 依赖走 `frontend` catalog；Storybook 相关走 `storybook` catalog；`shadcn` 走 `tooling`。
- 不放页面、路由、业务组件；这些属于 `apps/frontend`。
- `exports` 与 `src` 目录结构必须同步；新增顶层目录时补 export。`stories/` 不对外导出。
- 当前没有独立构建；测试与 lint / format 已接入，Storybook 承担预览、文档、MCP 与浏览器组件测试。

## 相关文档

- 包级 AI 规则：[AGENTS.md](AGENTS.md)
- 跨工具入口：[AGENTS.md](AGENTS.md)
- 前端：[../../apps/frontend/README.md](../../apps/frontend/README.md)
- 项目总览：[../../README.md](../../README.md)

## LeiBox 原版组件

- `src/components/liquid-glass/` 保存 CLI 从官方注册表安装的 GlassSelect、弹层与快照、光带、折射渲染内核。UI SDK 两个依赖通过 frontend catalog 锁定版本。MIT 许可证和来源说明在同目录。
- `src/lib/liquid-glass/theme-turn.ts` 向应用暴露受控主题提交，保留上游参数。
- `src/lib/pixel-toggle/` 保存页面下载的原版像素开关及原生生命周期，来源与标题栏适配见 SOURCE.md。
- `stories/leibox-originals.stories.tsx` 提供原版组件的浏览器预览。三个第三方目录整体豁免 jsdom 覆盖率，豁免与类型检查约定见 [AGENTS.md](AGENTS.md)。
