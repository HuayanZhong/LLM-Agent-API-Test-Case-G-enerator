# Tasks

## 1. 源码分组

- [x] 1.1 新建 `modules/auth/schemas/`、`guards/`、`infrastructure/`，把 `auth.schema.ts` 移到 `schemas/login.schema.ts`，`session.guard.ts` 移到 `guards/`，`session-store.ts` 与 `supabase-client.ts` 移到 `infrastructure/`；`pnpm --filter bff test` 仍通过（此时先只移动、未改 import 预期失败，改完 1.2 后再验证）
- [x] 1.2 修正源码相对 import：`auth.controller.ts`、`auth.module.ts`、`session.guard.ts`、`session-store.ts`、`supabase-client.ts` 指向新位置；`pnpm --filter bff build` 退出 0

## 2. 测试集中

- [x] 2.1 新建 `modules/auth/__tests__/`，把 7 个 auth spec 与 `cors.spec.ts` 中受影响的引用一并处理：auth spec 全部移入 `__tests__/` 并改为 `../../` 前缀，`src/config/cors.spec.ts` 改为引用 `../modules/auth/guards/session.guard.js`；`pnpm --filter bff test` 64 个用例全过、行覆盖率 ≥ 95%
- [x] 2.2 `pnpm --filter bff lint`、`format`、`check-types`、`knip`、`sherif` 全部退出 0

## 3. 文档

- [x] 3.1 更新 `apps/bff/README.md` 的目录树与 `apps/bff/CLAUDE.md` 的入口/约束描述，路径与移动结果一致；`apps/bff/AGENTS.md` 若无需改动则保持
- [x] 3.2 在仓库根跑 `pnpm exec openspec validate --all`，退出 0

## Workflow follow-up

- 验收通过后归档本变更；归档前确认 `openspec list` 无其他活跃变更。
