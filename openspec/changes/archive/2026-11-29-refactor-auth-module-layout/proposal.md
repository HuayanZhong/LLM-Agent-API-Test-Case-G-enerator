# Proposal

## Why

`apps/bff/src/modules/auth/` 当前把 8 个源码文件与 7 个 spec 全部平铺在同一层：传输层、领域方法、输入 schema、守卫、错误映射、会话存储与 Supabase 适配器混在一起，新增注册 / OTP 端点时还会继续变长。测试与源码同名同层，也更难一眼看清模块由哪几块组成。

本变更只调整目录与文件位置，不改变任何对外行为、依赖或运行时语义。

## What Changes

- 源码按职责收进子目录，`auth.module.ts` / `auth.controller.ts` / `auth.service.ts` / `auth-error.mapper.ts` 留在模块根：
  - `schemas/login.schema.ts`（由 `auth.schema.ts` 改名）
  - `guards/session.guard.ts`
  - `infrastructure/session-store.ts`、`infrastructure/supabase-client.ts`
- 所有 `*.spec.ts` 集中到 `modules/auth/__tests__/`，与被测源码不再同层；Vitest 的 `src/**/*.spec.ts` 匹配不变，`tsconfig.build.json` 的 `**/*spec.ts` 排除不变。
- 同步修正相对 import 路径（源码之间、spec 与被测源码之间、`src/config/cors.spec.ts` 对 `SESSION_HEADER` 的引用）。
- 同步 `apps/bff/README.md` / `CLAUDE.md` 中的目录说明。
- **不新增**依赖、端点、schema 或行为；不改 `@workspace/types`、`turbo.json`、环境变量与 CORS 语义。

## Capabilities

### New Capabilities

无。目录重构不改变对外可观察行为，`.openspec.yaml` 声明 `skip_specs: true`。

### Modified Capabilities

无。

## Impact

- 代码：`apps/bff/src/modules/auth/`（移动与改名，不改内容）；`apps/bff/src/config/cors.spec.ts`（更新 import）
- 文档：`apps/bff/README.md`、`apps/bff/CLAUDE.md`
- 不涉及：frontend、desktop、backend、数据库、Supabase、OpenSpec 主规格
