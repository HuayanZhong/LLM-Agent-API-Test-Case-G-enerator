# storybook-testing Specification

## Purpose

为 `@workspace/ui` 的 Storybook 提供浏览器模式组件测试能力：stories 可作为测试执行交互断言、可访问性检查与覆盖率统计，并与现有 jsdom 单元测试并行存在。

## Requirements

### Requirement: Storybook 组件测试入口

`packages/ui` SHALL 提供独立的 Storybook 测试脚本，在真实浏览器中把 stories 作为组件测试执行；该脚本 MUST NOT 改变根 `pnpm test` 的范围与语义。

#### Scenario: 本地运行 story 测试

- **WHEN** 开发者执行 `pnpm --filter @workspace/ui test:storybook`
- **THEN** 可测试的 stories 在浏览器中运行，失败用例以非零退出码报告

#### Scenario: 现有 jsdom 测试不受影响

- **WHEN** 执行根 `pnpm test`
- **THEN** 各 workspace 仍按原 jsdom 配置与 95% 行覆盖率门槛运行，不启动浏览器

### Requirement: 交互测试

Story 文件 SHALL 支持 play 函数断言用户交互；至少一个组件 story MUST 包含可执行的交互断言。

#### Scenario: 交互断言失败

- **WHEN** play 函数中的断言与实际渲染行为不一致
- **THEN** 该 story 在 Storybook 测试运行中被标记为失败

### Requirement: 测试运行中的可访问性检查

Storybook 测试运行 SHALL 包含可访问性检查，违规项 MUST 与组件测试结果在同一测试面板中呈现。

#### Scenario: 存在可访问性违规

- **WHEN** story 渲染出缺少可访问名称的交互元素
- **THEN** 可访问性检查报告该项违规，并指出对应 story

### Requirement: 覆盖率报告

Storybook 测试运行 SHALL 支持生成覆盖率报告，报告 MUST 覆盖被测组件的源码。

#### Scenario: 生成覆盖率

- **WHEN** 以覆盖率模式运行 Storybook 测试
- **THEN** 产出覆盖率报告文件，并可在测试面板中查看

### Requirement: 组件 story 覆盖

`packages/ui/src/components` 下的每个组件文件 SHALL 有同名 story（`stories/<name>.stories.tsx`），并由 Storybook 测试 project 执行。

#### Scenario: 新增组件未补 story

- **WHEN** `src/components` 新增组件但没有同名 story 文件
- **THEN** 组件覆盖校验测试失败，提示缺失的组件文件

### Requirement: Story 可访问性零违规

Storybook 测试运行中的可访问性检查 MUST NOT 报告 violation。

#### Scenario: 对比度或标签违规

- **WHEN** story 渲染出对比度不足或缺少可访问名称的元素
- **THEN** 可访问性检查报告违规；修复后重跑必须为 0 条违规
