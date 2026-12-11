# AGENTS.md

`packages/vitest-config` 的包级规则，Claude Code 与 Codex 共用这一份正文；同目录 `CLAUDE.md` 只有一行 `@AGENTS.md`。项目级规则见 [../../AGENTS.md](../../AGENTS.md)。

## 本包职责

`@workspace/vitest-config`：workspace 共享的 Vitest profile（`base` / `react`）。只有一份源码与文档，没有 build、没有进程、没有端口。

## 命令与端口

- 无端口、无 dev/build 脚本。
- `pnpm --filter @workspace/vitest-config check-types` 做本包类型检查。
- `pnpm --filter @workspace/vitest-config lint` / `format` 检查本包源码，配置用根 `.oxlintrc.json` / `.oxfmtrc.json`。
- 消费侧验证：`pnpm --filter backend test`、`pnpm --filter bff test`、`pnpm --filter frontend test`、`pnpm --filter @workspace/ui test`；仓库根是 `pnpm test`。

## 目录与入口

- `src/index.ts`：`base`（Node 环境）与 `react`（jsdom）；`react` 用对象展开复用 `base`。
- `package.json` 的 `exports` 指向 `./src/index.ts`，TypeScript 与 Node 都按这个入口解析。

## 本包约束

- 包内**不写相对 import**。Node 的 ESM 不会把 `./base.js` 改写成 `./base.ts`；写 `./base.ts` 则要求每个消费方都开 `allowImportingTsExtensions`（目前只有 BFF 配了改写），源码包没有构建、无法保证所有消费方一致。profile 多了就继续用对象展开，不要拆文件。
- 只写无路径语义的 `test` 选项。`include` / `setupFiles` / `coverage.include` / `coverage.exclude` 留在消费包；Vitest 用包根解析这些路径。
- 覆盖率公共项只在这里：`provider: "v8"`、`reporter: ["text", "lcov", "json-summary"]`、`thresholds: { lines: 95 }`。`coverage.enabled` 不打开，交给各包 `test` 脚本的 `--coverage`。HTML 报告按需用 `--coverage.reporter=html` 生成。`packages/ui` 的 `storybook` project 会移除本 profile 的 `thresholds`，由 `test` 脚本传 `--coverage.thresholds.lines=95`，避免浏览器覆盖率运行被门槛拦截；其他包仍直接继承 95%。
- 不把 `globals: true` 放进 profile。测试文件显式 `import`，也避免 `vitest/globals` 与 `nest build` 的老问题。
- 本包以 `.ts` 源码加载，依赖 Node 26 类型剥离与 pnpm 符号链接；不要把包目录复制进 `node_modules`，也不要把 `exports` 改到 `dist`。
- 不承载 Storybook `addon-vitest` 与 Playwright 配置，浏览器测试留在 `packages/ui`；Oxlint / Oxfmt 配置在仓库根，本包只提供 `lint` / `format` 脚本。

## 改动前读什么

- 文档同步规则：[../../.claude/rules/doc-sync.md](../../.claude/rules/doc-sync.md)
- 共享 tsconfig 包的同类边界：[../typescript-config/AGENTS.md](../typescript-config/AGENTS.md)
- 包本地说明：[README.md](README.md)

## 验证

- `pnpm --filter @workspace/vitest-config check-types` 退出码 0。
- 改 profile 后跑四个包的 `test`，确认行覆盖率仍 ≥ 95%，且 `functions` / `branches` / `statements` 正常出现在报告里；再跑 `pnpm --filter @workspace/ui test:storybook`，确认浏览器 project 仍可用。
- 仓库根 `pnpm check-types` 退出码 0（消费方会类型检查本包源码）。

## 入口与索引

- 本包说明：[README.md](README.md)
- 消费方：`apps/backend`、`apps/bff`、`apps/frontend`、`packages/ui` 各有一份 `vitest.config.ts`
- 根规则：[../../AGENTS.md](../../AGENTS.md)
- 项目工作流：[OpenSpec 索引](../../openspec/README.md)
