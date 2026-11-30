# Proposal

## Why

BFF 的 OpenAPI 文档目前只有运行时入口 `/docs-json`。Apifox 的「Git 仓库导入」需要仓库里有一份静态 JSON / YAML 文件，运行中的接口不能作为导入源。每次手抄或从浏览器另存都会过期，因此需要把同一份 `SwaggerModule.createDocument()` 的结果导出成仓库文件，并保留一条可重复执行的命令。

## What Changes

- 新增 `apps/bff/src/scripts/export-openapi.ts`：用 `NestFactory.create` 装配 `AppModule`（不监听端口、不连 Supabase，缺失 env 时填占位值），生成文档并写入 `apps/bff/openapi.json`；`info.version` 从 `package.json` 读取，避免手写版本号漂移。
- `apps/bff/package.json` 新增 `openapi:export`：`nest build && node dist/scripts/export-openapi.js`。
- `src/config/openapi.ts` 增加 `.addServer("http://127.0.0.1:4000", "本地 BFF（默认端口）")`，让导入方拿到可用 Base URL。
- 生成的 `apps/bff/openapi.json` 提交进仓库，供 Apifox 从 Git 直接导入。
- `vitest.config.ts` 的覆盖率排除新增 `src/scripts/**`：导出脚本由 `openapi:export` 验证，不纳入单元覆盖率分母。
- 文档：`apps/bff/README.md` 补命令与文件说明；`CLAUDE.md` 补“改端点后重新导出”的约束。
- **不新增**端点、不改运行时行为、不改依赖、不接入 CI 差异校验（后续需要再加 `openapi:check`）。

## Capabilities

### New Capabilities

无。导出脚本是开发期工具，不改变对外行为；`.openspec.yaml` 声明 `skip_specs: true`。

### Modified Capabilities

无。

## Impact

- 代码：`apps/bff/src/scripts/export-openapi.ts`、`apps/bff/src/config/openapi.ts`、`apps/bff/vitest.config.ts`
- 产物：`apps/bff/openapi.json`
- 文档：`apps/bff/README.md`、`apps/bff/CLAUDE.md`
- 不涉及：frontend、desktop、backend、数据库、Supabase、环境变量声明、`turbo.json`
