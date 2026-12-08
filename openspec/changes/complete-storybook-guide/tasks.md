# Tasks

## 1. 依赖与版本

- [x] 1.1 在 `pnpm-workspace.yaml` 的 `storybook` catalog 增加 `@storybook/addon-vitest`，在 `testing` catalog 增加 `@vitest/browser-playwright` 与 `playwright`；在 `packages/ui/package.json` 用 `catalog:` 引用三项。验证：`pnpm install` 成功，`pnpm list -r --depth 0 | grep -E "addon-vitest|browser-playwright|playwright"` 显示版本与 `storybook`、`vitest` 锁步，`pnpm sherif` 通过
- [x] 1.2 本地下载 Chromium：`pnpm exec playwright install chromium`。验证：命令退出码 0，`pnpm exec playwright --version` 有输出

## 2. Storybook 与 Vitest 配置

- [x] 2.1 在 `packages/ui/.storybook/main.ts` 的 addons 中注册 `@storybook/addon-vitest`。验证：`pnpm --filter @workspace/ui storybook` 启动无 addon 解析错误，页面正常打开
- [x] 2.2 把 `packages/ui/vitest.config.ts` 改为 `unit` 与 `storybook` 两个 project：`unit` 保留现有 `include`、`setupFiles` 与 jsdom；`storybook` 使用 `storybookTest({ configDir: ".storybook" })`、`browser.enabled`、`provider: playwright({})`、`instances: [{ browser: "chromium" }]`，且不继承 `__tests__/setup.ts`。验证：`pnpm --filter @workspace/ui test` 通过，`pnpm --filter @workspace/ui test:storybook` 通过
- [x] 2.3 调整脚本：`test` 改为 `vitest run --project unit --coverage`，`test:watch` 限 `unit`，新增 `test:storybook` = `vitest run --project storybook`；覆盖率门槛从 `packages/ui` 配置移到 `test` 脚本的 `--coverage.thresholds.lines=95`。验证：根 `pnpm test` 仍只跑 jsdom 且行覆盖率 ≥ 95%；临时用 `--coverage.thresholds.lines=100` 运行会失败，确认门槛仍生效（实际行覆盖率 100%，改用 `--coverage.thresholds.lines=101` 验证，退出码 1）

## 3. 交互测试

- [x] 3.1 在 `packages/ui/stories/checkbox.stories.tsx` 的 `WithLabel` story 增加 play 函数：点击标签断言复选框选中，再点一次断言取消。验证：`pnpm --filter @workspace/ui test:storybook` 中该 story 通过；Storybook 的 Interactions 面板能看到步骤

## 4. 测试面板与可访问性

- [x] 4.1 启动 Storybook，在测试面板运行组件测试、可访问性检查与覆盖率，确认 `Test your components`、`Run accessibility tests`、`Generate a coverage report` 三项在 Get started 清单中完成。验证：Guide 页面（`/settings/guide`）对应条目变为已完成，测试面板显示通过/违规与覆盖率结果
- [x] 4.2 记录可访问性检查结果；若出现现有组件违规，逐条记录为后续事项，不在本变更扩大修复范围。验证：测试面板结果或记录文档中能查到每条违规与去向
  - 记录：5 条既有告警（Alert / 危险、Button / 危险、Sonner / 错误为 `color-contrast` serious；InputOTP / 默认、禁用为 `label` critical），已写入 `packages/ui/README.md` 的「组件测试」表，后续单独修复。

## 5. 文档与规则同步

- [x] 5.1 更新 `packages/ui/CLAUDE.md`（解除「不引入 addon-vitest / Playwright」、补充 `test:storybook`、Chromium 前置与验证命令）、`packages/vitest-config/CLAUDE.md` 与 `README.md` 的边界表述、根 `CLAUDE.md` 与 `packages/ui/README.md` 的 MCP 工具集说明（新增 `run-story-tests`）、`openspec/config.yaml` 的 context、`doc/development.md` 的本地前置条件。验证：`grep -rn "不引入 \`@storybook/addon-vitest\`\|不含 \`test-run\`" --include='*.md' --include='*.yaml' .` 不再命中旧表述；文档里的命令实际可执行
- [x] 5.2 添加 changeset（功能 PR 要求）。验证：`pnpm changeset status` 或 `.changeset/*.md` 中存在本次变更条目

## 6. 集成验证

- [x] 6.1 依次运行 `pnpm test`、`pnpm check-types`、`pnpm lint`、`pnpm format`、`pnpm knip`、`pnpm sherif`，全部退出码 0。验证：命令输出与退出码
- [x] 6.2 打开 Storybook Get started 清单，确认可完成的条目已变绿；`Publish your Storybook for feedback` 与视觉测试两项按外部账号限制保持跳过，并在交付说明中记录。验证：清单截图或状态描述
  - 结果：清单 94%；`Publish` 与 `Install Visual Tests addon` 已跳过，`Run visual tests` 因未安装 Visual Tests addon 仍为禁用；截图 `scratch/storybook-guide-94.png`。

## 7. 可访问性修复与组件 story 全覆盖

- [x] 7.1 把浅色 `--destructive` 调到 `oklch(0.547 0.224 28.5)`，destructive 按钮 hover 保持 10% 底色并用边框反馈；同步 `doc/ui-design.md`。验证：`pnpm --filter @workspace/ui test:storybook` 通过，Storybook Accessibility 面板 0 条违规
- [x] 7.2 `packages/ui/stories/input-otp.stories.tsx` 给 `InputOTP` 补 `aria-label="验证码"`。验证：InputOTP 默认/禁用两个 story 的 `label` 违规消失
- [x] 7.3 新增 `stories/dropdown-menu.stories.tsx`、`stories/click-spark.stories.tsx`、`stories/scanner.stories.tsx`；dropdown 用 play 函数打开菜单并选择菜单项。验证：`pnpm --filter @workspace/ui test:storybook` 通过，三个 story 出现在测试面板
- [x] 7.4 新增 `packages/ui/__tests__/story-coverage.test.ts`，断言 `src/components/*.tsx` 每个组件都有同名 `stories/<name>.stories.tsx`。验证：`pnpm --filter @workspace/ui test` 通过；临时删除一个 story 文件时测试失败
- [x] 7.5 重跑 Storybook Accessibility 与覆盖率，确认 0 warning；更新 `packages/ui/README.md` 的告警表（改为已修复说明）与 changeset。验证：测试面板 0 warning，Guide 的 Testing 条目保持完成
- [x] 7.6 全量检查 `pnpm test`、`pnpm check-types`、`pnpm lint`、`pnpm format`、`pnpm knip`、`pnpm sherif` 全部退出码 0

## Workflow follow-up

- 评审通过后归档本变更，确认 `openspec/specs/storybook-testing/spec.md` 已合并进主规格。
