# AGENTS.md

`apps/backend` 的包级规则，Claude Code 与 Codex 共用这一份正文；同目录 `CLAUDE.md` 只有一行 `@AGENTS.md`。项目级规则见 [../../AGENTS.md](../../AGENTS.md)。

## 本包职责

本地领域服务目前提供 HTTP 边界和健康检查。接口、契约、用例、比对、知识与报告属于后续业务。BFF 尚未调用本包，接入方向见 [BFF 与后端的分工](../../doc/architecture/bff.md)。

## 命令与端口

```bash
pnpm --filter backend dev     # 5000
pnpm --filter backend build
pnpm --filter backend test    # vitest run --coverage，行覆盖率 ≥ 95%
pnpm --filter backend test:watch
pnpm --filter backend lint    # oxlint .，根配置
pnpm --filter backend format  # oxfmt --check .，根配置
pnpm --filter backend start:prod
```

端口读 `process.env.BACKEND_PORT ?? 5000`；不要占用 3000 或 4000。根 `.env` / `.env.development` 里的 `BACKEND_PORT` 必须在 `turbo.json` 的 `dev.env` 声明后才会传入。`main.ts` 只监听 `127.0.0.1`，与 BFF 一致，`/docs` 与后续业务路由不对局域网暴露。

## 目录与入口

- 启动：`src/main.ts`；装配：`src/bootstrap.ts` 的 `configureBackendApplication`，生产入口与 HTTP 测试共用；根模块：`src/app.module.ts`，只做模块装配；现有路由：`src/modules/health/controllers/health.controller.ts`；生成模块占位：`src/modules/generation/generation.module.ts`。`main.ts` 用 `ConsoleLogger` 并在 `listen` 前调用 `enableShutdownHooks()`：`json: !process.stdout.isTTY || !process.stderr.isTTY`（终端彩色文本，管道 / 日志采集输出 JSON）、`logLevels`、`redact`；访问日志与错误日志采用“短消息 + 结构化参数”。
- 环境变量：`src/config/config.ts` 定义 `backendEnvSchema` 与 `loadConfig()`，测试在 `src/config/__tests__/config.spec.ts`；端口只从这里取。
- `GET /health` 的返回形状来自 `@workspace/types` 的 `HealthResponse`，只做 `import type` 标注；入参 DTO 与校验规则留在本包。
- 测试：放所属模块或目录的 `__tests__/`，文件名为 `*.spec.ts`；e2e 后续放 `test/**/*.e2e-spec.ts`。
- 业务模块按领域放 `src/modules/<domain>/`，内部按 `controllers/`、`services/`、`dtos/` 等分，在 `AppModule` 注册；跨模块依赖用 Nest provider，不直接 import 其他 app。
- 请求追踪：`src/common/middleware/request-context.middleware.ts` 复用或生成 `X-Request-Id`，响应回写同一值；访问日志记录请求 ID、方法、路由、状态与耗时，不记录请求体。
- 错误与校验：`src/common/exceptions/backend-http-error.exception.ts` 定义内部错误体与 `invalidInput`；`src/common/filters/backend-http-exception.filter.ts` 在 `AppModule` 通过 `APP_FILTER` 全局注册。错误体为 `{ statusCode, code, message, requestId }`，校验失败额外带 `fields`；未知异常只返回 `internal_error` 与稳定文案。声明 `@Body({ schema })` 的路由由全局 `StandardSchemaValidationPipe` 校验；本包暂未引入 zod，首个业务路由接入时再加。
- API 文档：`src/config/openapi.ts` 生成 OpenAPI，`configureBackendApplication` 挂载 `/docs`（Swagger UI）与 `/docs-json`；health 的响应 schema 在 `src/modules/health/dtos/health.schema.ts`。文档只描述内部契约，不加认证方案，不提交仓库快照。

## 本包约束

- ESM：`"type": "module"`，所有相对 import 必须带 `.js` 后缀。
- `tsconfig.json` 使用 `module: nodenext`、`types: ["node"]`；不要把 `vitest/globals` 加回来，`nest build` 会失败。
- 测试配置继承 `@workspace/vitest-config` 的 base 导出；`include` 只认 `src/**/*.spec.ts`，不要写 `vitest/globals`。
- 覆盖率只卡行覆盖率 95%（`coverage.thresholds.lines`）；`src/main.ts` 是 bootstrap 入口，`src/**/__tests__/**` 是测试与测试辅助，都已在 `coverage.exclude` 中排除。
- `nest build` 会先删 `dist/`（`deleteOutDir`）；`tsconfig.build.json` 的 `**/*spec.ts` 保证测试不进 dist。
- 系统红线：只诊断与复验，不改被测代码；测试报告是唯一交付物。业务实现时不要越界。
- `@workspace/config` 是运行时依赖，放在 `dependencies`；环境变量统一走 `loadConfig()`，不要在 `main.ts` 或业务代码里直接读 `process.env`。非法端口会在启动阶段抛 `EnvError` 并中止，这是预期行为。
- 跨应用共享类型只从 `@workspace/types` 用 `import type` 引用；controller 入参 DTO、`class-validator` 规则与装饰器类一律留在本包，不进共享包。
- 当前没有数据库与 Agent；测试与 lint / format 已接入，覆盖 health、请求追踪、错误边界与 Swagger 文档。新增能力先走 OpenSpec 提案。
- Lint / format 用根 `.oxlintrc.json` / `.oxfmtrc.json`，本包只提供 `lint` / `format` 脚本；Nest 源文件已统一为双引号、无分号。
- 包内技能：`.claude/skills/` 是 Nest 官方 `@nestjs/skills`（`nestjs`、`nestjs-feature`、`nestjs-testing`、`nestjs-data`、`nestjs-production`），只在 `apps/backend` 子树会话按需加载。它们是通用配方，与本节或根 `AGENTS.md` 冲突时以包级规则为准；`nestjs-data` 只在本包接入数据库时参考（当前无数据库），`nestjs-production` 的 `@nestjs/config` / `@nestjs/terminus` 方案与 `@workspace/config` 的 `loadConfig()` 并存前先评估，不要直接引入。

## 改动前读什么

- 端口与全局命令：[../../README.md](../../README.md)
- BFF 边界：[../bff/AGENTS.md](../bff/AGENTS.md)
- 文档同步：[../../.claude/rules/doc-sync.md](../../.claude/rules/doc-sync.md)
- 注释规则：[../../.claude/rules/code-comments.md](../../.claude/rules/code-comments.md)
- Nest 官方技能：`.claude/skills/`（见「本包约束」最后一条）

## 验证

- `pnpm --filter backend build` 退出码 0。
- `pnpm --filter backend test` 用例通过，行覆盖率 ≥ 95%。
- `pnpm --filter backend dev` 后 `curl http://localhost:5000/health` 返回 `{"status":"ok","service":"backend"}`。
- `curl -i -H "x-request-id: trace" http://localhost:5000/health` 的响应头回显 `trace`；不带该头时返回 UUID。
- `curl -i http://localhost:5000/missing` 返回 404 与 `{"statusCode":404,"code":"http_404",...}`。
- `curl http://localhost:5000/docs-json` 返回包含 `/health` 的 OpenAPI 文档；`GET /docs` 返回 Swagger UI。

## 入口与索引

- 本包说明：[README.md](README.md)
- BFF：[../bff/AGENTS.md](../bff/AGENTS.md)
- 项目工作流：[OpenSpec 索引](../../openspec/README.md)
