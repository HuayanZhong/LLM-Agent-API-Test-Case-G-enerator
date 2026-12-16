# Design

## Context

`packages/ui` 目前只有一份 Vitest 配置：jsdom 环境、`__tests__/**`、行覆盖率 95%，根 `pnpm test` 经 Turbo 在 CI 中执行，不安装浏览器。Storybook 11.0.2 只装了 docs / a11y / themes / mcp 四个 addon；`@storybook/addon-vitest` 缺席。2026-11-14 的两次变更把「Storybook 测试 + Playwright」记为「测试栈统一 later」，现在 Vitest 与覆盖率门槛已经落地，前提满足。

Storybook 11 的 Get started 清单直接对应到这条链路：`Install Vitest addon` 解锁 `Test your components` 与 `Generate a coverage report`；`Run accessibility tests` 依赖测试面板；`Test functionality with interactions` 只需要 play 函数；`Check responsiveness with Viewports` 由 core 内置的 viewport 工具完成，无需新增依赖。`Publish your Storybook for feedback` 与视觉测试需要 Chromatic 账号，不在本次范围。

## Goals / Non-Goals

**Goals:**

- 在 `packages/ui` 增加浏览器模式的 Storybook 组件测试，保留现有 jsdom 单元测试与根 `pnpm test` 语义。
- 通过一个真实 story 的 play 函数验证交互测试路径。
- 让可访问性检查与覆盖率统计在 Storybook 测试面板中可用。
- 解除仓库文档里的暂缓限制，并同步 MCP 工具集说明。

**Non-Goals:**

- 不接 Chromatic、不做视觉回归与 Storybook 发布。
- 不把浏览器测试加入 CI，也不改变 `pnpm install` 后根 `pnpm test` 无需额外前置条件的承诺。
- 不改现有 `__tests__` 用例与共享 Vitest profile 的公共项。

## Decisions

### 1. 手动接入，不用 `storybook add` 自动安装

自动安装会写入普通 semver 并改写配置，与仓库的 catalog 引用、sherif / knip 检查冲突。改为手工添加依赖与配置，版本统一进 `pnpm-workspace.yaml` 的 catalog。

### 2. 用两个 Vitest project，project 名固定为 `storybook`

Vitest 5 不会把根配置当成 project；Storybook 的测试面板固定执行 `vitest --project storybook run`，所以 `packages/ui/vitest.config.ts` 改成：

- `unit`：沿用现有 `include`、`setupFiles`、jsdom 与覆盖率配置。
- `storybook`：`plugins: [storybookTest({ configDir: ".storybook" })]`，`browser.enabled`，`provider: playwright({})`（来自 `@vitest/browser-playwright`），`instances: [{ browser: "chromium" }]`，并且不继承 `__tests__/setup.ts`。

脚本拆开：`test` 改为 `vitest run --project unit --coverage`，`test:watch` 同理限 `unit`，新增 `test:storybook` = `vitest run --project storybook`。这样根 `pnpm test` 仍只跑 jsdom，CI 不需要 Chromium。

### 3. 覆盖率门槛移到 `test` 脚本

Vitest 的 coverage 是全局选项，project 级 `extends: false` 也不能隔离；如果保留 95% 门槛，Storybook 的覆盖率运行会被 story 覆盖率拉低而失败。做法：`packages/ui` 配置里不再声明 `thresholds`，由 `test` 脚本显式传 `--coverage.thresholds.lines=95`。共享 `@workspace/vitest-config` 的公共门槛不动，其他包行为不变。备选方案（保留门槛、接受 story 覆盖率运行失败）会破坏清单里的覆盖率条目，放弃。

### 4. 依赖版本锁步

- `@storybook/addon-vitest` 放 `catalog:storybook`，与 `storybook` 同组升级；11.0.2 与 11.0.3 的 peer 差异要求两包一起升，不能单独升级 addon。
- `@vitest/browser-playwright` 放 `catalog:testing`，与 `vitest` 保持锁步（5.1.2 的 peer 是精确版本）。
- `playwright` 放 `catalog:testing`；Chromium 只在本地用 `pnpm exec playwright install chromium` 下载，不写进 `pnpm install` 生命周期。
- `knip` 对间接使用的 `playwright` 要么加 `ignoreDependencies`，要么用脚本显式调用；实现时以 `pnpm knip` 结果为准。

### 5. 不新增 `vitest.setup.ts`

Storybook 11 的 Vitest 插件会注入内部 setup 与 project annotations；浏览器项目不需要手写 setup 文件。若 TS 需要浏览器 provider 类型，在 `vitest.config.ts` 顶部加 `/// <reference types="@vitest/browser-playwright" />`，避免生成 `vitest.shims.d.ts`。

### 6. 交互示例复用现有 story

在 `stories/checkbox.stories.tsx` 的 `WithLabel` 上加 play 函数：点击标签、断言复选框选中，再点一次断言取消。复用现有 story，不新增组件，也能让清单的交互条目自动完成。

### 7. Viewport 不新增依赖

Storybook 11 core 的 `FEATURES.viewport` 默认为 true，工具栏自带 `Viewport size` 菜单；清单条目只需要在 story 视图里选择一次设备尺寸。文档里记录操作路径即可。

### 8. destructive 文本改用更深的浅色 token

axe 报出的 3 条 `color-contrast` 都来自 destructive 文本：`--destructive` 在浅色下是 `oklch(0.577 0.245 27.325)`（#e7000b），落在 `bg-destructive/10` 的浅红底（#fde6e7）上只有 4.01:1；Alert 描述再叠加 `/90` 透明度后是 4.49:1。把浅色 `--destructive` 调到 `oklch(0.547 0.224 28.5)`（≈ #d40009）：tint 上 4.62:1，白底 5.52:1，Alert 描述 5.14:1，均过 AA。深色 token 不变（实测 5.31–6.21:1）。

destructive 按钮的 hover 原本把底色从 10% 提到 20%，会把这个比例拉回 3.8:1；改为保持 10% 底色、用 `hover:border-destructive/40` 提供反馈（深色对应 20% 底色），这样默认与 hover 都 ≥ 4.5:1。

### 9. 组件 story 覆盖用测试锁住

`src/components` 现有 11 个组件，`stories` 只覆盖 8 个；`dropdown-menu`、`click-spark`、`scanner` 没有 story。补三个 story 后，新增 `__tests__/story-coverage.test.ts` 按同名文件检查 `stories/<name>.stories.tsx`，缺一个就失败。这样以后新增组件不会悄悄失去浏览器测试覆盖。`click-spark` / `scanner` 的 canvas 对测试不可见，story 只验证可渲染与不阻塞交互。

## Risks / Trade-offs

- [Storybook 版本组漂移导致 peer 不满足] → `@storybook/addon-vitest` 与 `storybook` 同组升级；安装后跑 `pnpm sherif` 与 `pnpm install` 验证。
- [本地首次运行缺少 Chromium] → 文档写明 `pnpm exec playwright install chromium`；错误提示指向该命令。
- [覆盖率门槛被移动到脚本后 CI 失效] → `test` 脚本仍传 `--coverage.thresholds.lines=95`，改动后跑一次根 `pnpm test` 确认 CI 的 95% 门槛仍然生效。
- [`knip` 把 `playwright` 判成死依赖] → 按实现结果加 `ignoreDependencies` 或显式脚本。
- [addon-vitest 让 addon-mcp 暴露 `run-story-tests`] → 同步根 `CLAUDE.md`、`packages/ui` 文档、`openspec/config.yaml` 的 MCP 工具集描述。

## Migration Plan

1. 加入 catalog 与 devDependencies，安装依赖并在本地下载 Chromium。
2. 改 `main.ts`、`vitest.config.ts` 与脚本，跑 `test:storybook` 与根 `pnpm test`。
3. 打开 Storybook，在测试面板跑一次组件测试、可访问性与覆盖率，确认清单条目变绿。
4. 同步文档与 OpenSpec context；提交 changeset。
5. 回滚：移除 addon、project 与三个依赖，恢复 `test` 脚本；浏览器缓存不影响仓库。
