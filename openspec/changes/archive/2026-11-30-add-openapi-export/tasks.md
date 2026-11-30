# Tasks

## 1. 导出能力

- [x] 1.1 `src/config/openapi.ts` 增加 `.addServer("http://127.0.0.1:4000", "本地 BFF（默认端口）")`；`pnpm --filter bff check-types` 退出 0
- [x] 1.2 新增 `src/scripts/export-openapi.ts`：补缺失 env → `NestFactory.create(AppModule, { logger: false })` → `createDocument` → 用 `package.json` 覆盖 `info.version` → 写入 `apps/bff/openapi.json` → `app.close()`；`pnpm --filter bff build` 退出 0
- [x] 1.3 `apps/bff/package.json` 增加 `"openapi:export": "nest build && node dist/scripts/export-openapi.js"`；执行后 `apps/bff/openapi.json` 存在，`paths` 含 `/health`、`/auth/login`、`/auth/session`、`/auth/logout`，`info.version` 等于 `package.json` 的版本

## 2. 测试与静态检查

- [x] 2.1 `vitest.config.ts` 的 `coverage.exclude` 增加 `src/scripts/**`；`pnpm --filter bff test` 通过且行覆盖率 ≥ 95%
- [x] 2.2 `pnpm --filter bff lint`、`format`、`pnpm check-types`、`pnpm knip`、`pnpm sherif` 全部退出 0；若 `knip` 报脚本未被引用，在 `knip.jsonc` 为 `apps/bff` 显式声明 `entry`

## 3. 文档

- [x] 3.1 `apps/bff/README.md` 补 `openapi:export` 命令、`openapi.json` 说明与 Apifox 导入提示；目录树加入 `openapi.json` 与 `scripts/`
- [x] 3.2 `apps/bff/CLAUDE.md` 补“改动端点或 schema 后重新执行 `openapi:export` 并提交”的约束
- [x] 3.3 `pnpm exec openspec validate --all` 退出 0

## Workflow follow-up

- 验收通过后归档本变更。
