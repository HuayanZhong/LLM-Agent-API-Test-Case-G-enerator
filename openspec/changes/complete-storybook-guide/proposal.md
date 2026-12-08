# Proposal

## Why

Storybook 11 左上角 Get started 清单里，「Install Vitest addon」「Test your components」「Run accessibility tests」「Generate a coverage report」都依赖 `@storybook/addon-vitest`，仓库目前仍沿用 2026-11-14 的暂缓决定：等测试栈统一后再引入。当前 Vitest 与 95% 行覆盖率门槛已经落地，暂缓的前提已经消失；补上浏览器模式的组件测试后，Storybook 才能从「看组件」变成「测组件」，清单里可落地的条目也才有完成路径。

## What Changes

- 在 `packages/ui` 引入 `@storybook/addon-vitest`、`@vitest/browser` 与 Playwright provider，注册到 `.storybook/main.ts`，新增 Storybook 专用的浏览器测试项目；现有 jsdom 测试与根 `pnpm test` 保持不变。
- 新增独立的 `test:storybook` 脚本：本地跑 story 测试、交互测试与覆盖率报告，不并入根 `pnpm test`，避免所有 workspace 都被迫安装浏览器。
- 至少一个 story 增加 play 函数（交互测试），覆盖清单的「Test functionality with interactions」。
- 补齐 `dropdown-menu`、`click-spark`、`scanner` 的 stories，并加一条覆盖校验，保证 `src/components` 下每个组件都有 story 被浏览器测试执行；同时修复现有 5 条可访问性告警（destructive 文本对比度、InputOTP story 缺少可访问名称）。
- 确认 Viewport 预览可用；Storybook 11 core 已内置则只验证，不新增依赖。
- 解除文档里的暂缓限制：`packages/ui/CLAUDE.md`、`packages/vitest-config` 相关文档与 `openspec/config.yaml` 的 context 中「不引入 addon-vitest / Playwright」「MCP 不含 test-run」的表述同步更新。
- 清单中的纯交互项（改一次 Controls、跳过发布/视觉测试、把 CI 项标记完成）不产生代码变更，实施后按清单手动操作。

## Capabilities

### New Capabilities

- `storybook-testing`: Storybook 的组件测试能力——在浏览器模式下运行 stories 测试、交互测试（play 函数）、可访问性检查与覆盖率报告，并与现有 jsdom 单元测试共存。

### Modified Capabilities

（无。现有规格没有描述 Storybook 测试行为，不产生增量需求。）

## Impact

- 依赖：`@storybook/addon-vitest`、`@vitest/browser`、`@vitest/browser-playwright`（版本按 Storybook 11 / Vitest 5 的 peer 约束核对）加入 `catalog:storybook` 与 `catalog:testing`。
- 配置：`packages/ui/.storybook/main.ts`、`packages/ui/vitest.config.ts`（或新增 Storybook 专用 Vitest 配置）、`packages/ui/package.json`。
- 本地运行需要 Playwright 的 Chromium；CI 不变，不新增浏览器测试任务（清单的 CI 项已由现有 Vitest 组件测试满足）。
- 文档：`packages/ui/CLAUDE.md`、`packages/vitest-config/CLAUDE.md` 与 `openspec/config.yaml` 的 context。
- 明确不做：不接 Chromatic、不做视觉回归与 Storybook 发布（需要外部账号与 token）；不改现有测试用例；不把 Storybook 测试并入根 `pnpm test`。
