# Tasks

## 1. 目录与健康检查迁移

- [x] 1.1 新建 `apps/backend/src/modules/health/health.module.ts` 与 `controllers/health.controller.ts`，把 `GET /health` 从根 controller 迁入，返回形状仍为 `HealthResponse`；删除 `src/app.controller.ts` 与 `src/app.controller.spec.ts`，`AppModule` 改为 `imports: [HealthModule]`；健康检查由 HTTP 装配测试覆盖。验证：`pnpm --filter backend test` 通过，健康检查仍返回 `{"status":"ok","service":"backend"}`。
- [x] 1.2 新建空的 `src/modules/generation/generation.module.ts`，用注释说明后续接入生成业务，并在 `AppModule` 注册。验证：`pnpm --filter backend build` 通过，`pnpm knip` 不报未使用文件或依赖。
- [x] 1.3 同步 `apps/backend/README.md`、`CLAUDE.md`、`AGENTS.md` 的目录与入口说明（`src/modules/<domain>/`、health 位置、generation 占位）。验证：文档中的路径都存在，`pnpm --filter backend build` 通过。

## 2. 应用装配与请求追踪

- [x] 2.1 新增 `src/bootstrap.ts`，导出 `configureBackendApplication(app)`，先只装配请求上下文中间件；`main.ts` 改为解析配置、创建应用、调用装配、监听端口。验证：`pnpm --filter backend build` 与 `pnpm --filter backend check-types` 通过。
- [x] 2.2 新增 `src/config/headers.ts`（`REQUEST_ID_HEADER`）与 `src/common/middleware/request-context.middleware.ts`：复用调用方非空 `X-Request-Id`，缺失时生成 UUID，回写响应头，并在响应 `close` 时记录请求 ID、方法、路由、状态与耗时，不记录请求体。验证：HTTP 测试覆盖复用与生成两条路径。
- [x] 2.3 新增 HTTP 装配测试 `src/modules/health/__tests__/health.http.spec.ts`：用 `Test.createTestingModule({ imports: [AppModule] })` 创建应用、调用 `configureBackendApplication`、`listen(0)` 后发真实请求，覆盖健康检查 200 与 `X-Request-Id` 复用/生成。验证：`pnpm --filter backend test` 通过，行覆盖率 ≥95%。
- [x] 2.4 在 `apps/backend/README.md` 与 `CLAUDE.md` 补充请求追踪说明（响应头、日志字段、不含请求体）。验证：文档描述与 HTTP 测试断言一致。

## 3. 统一错误与请求校验

- [x] 3.1 新增 `src/common/exceptions/backend-http-error.exception.ts`（错误体类型、`BackendHttpError`、`invalidInput`）与 `src/common/filters/backend-http-exception.filter.ts`：HTTP 状态映射、未匹配路由 `404/http_404`、未知异常 `500/internal_error`、响应含 `requestId`、已发送响应直接结束；在 `AppModule` 通过 `APP_FILTER` 注册。验证：HTTP 测试覆盖 404 与未知异常，响应不含异常 message。
- [x] 3.2 在 `configureBackendApplication` 中注册 `StandardSchemaValidationPipe({ exceptionFactory: invalidInput })`；测试用最小 Standard Schema 替身声明一个 fixture 路由，校验失败返回 `400/validation_failed` 且 `fields` 含字段路径，路由处理不执行；合法请求正常执行。验证：对应 HTTP 测试通过。
- [x] 3.3 补充错误边界 HTTP 测试（`src/__tests__/bootstrap.http.spec.ts`）：404 统一错误体、未知异常 500 不泄漏 `fixture-secret`、校验失败与成功路径、响应已发送分支。验证：`pnpm --filter backend test` 通过，行覆盖率 ≥95%。
- [x] 3.4 更新 `apps/backend/README.md` 与 `CLAUDE.md` 的错误体、校验入口说明；同步 `doc/architecture/current.md`、`openspec/config.yaml` 的 `context` 与 `openspec/README.md` 的活跃变更索引。验证：文档与实际响应一致，`pnpm exec openspec validate --all --strict` 通过。
- [x] 3.5 新增 Changeset（`backend: minor`）到 `.changeset/`。验证：`pnpm check:changesets` 退出码为 0，版本文件只引用 `backend`。

## 4. 集成验证

- [x] 4.1 运行 `pnpm --filter backend test`、`check-types`、`lint`、`format`、`build`，全部通过且行覆盖率 ≥95%。验证：记录五条命令的退出码与覆盖率摘要。
- [x] 4.2 启动 `pnpm --filter backend start:prod`（构建产物，`BACKEND_PORT=5055`），用 `curl` 验证 `/health`、不存在路由的 404 错误体、`X-Request-Id` 的复用与生成；随后停止进程。验证：命令与输出写入本文件「验证记录」。
- [x] 4.3 运行 `pnpm knip` 与 `pnpm exec openspec validate --all --strict`，确认无新增死代码、无数据库/BFF/前端改动。验证：两条命令退出码为 0，`git diff --stat` 只包含本变更声明的文件。
- [x] 4.4 汇总验收记录（测试输出、覆盖率、curl 结果、文档 diff），写入本文件「验证记录」。验证：记录中的命令可在仓库根复跑。

## 5. Swagger 文档

- [x] 5.1 在 `apps/backend/package.json` 增加 `@nestjs/swagger`（`catalog:backend`），新增 `src/config/openapi.ts`（`API_DOCS_PATH`、`DocumentBuilder`、`createOpenApiDocument`）。验证：`pnpm install` 后 `pnpm --filter backend build` 通过。
- [x] 5.2 新增 `src/modules/health/dtos/health.schema.ts`，给 health controller 加 `@ApiTags`、`@ApiOperation`、`@ApiOkResponse`；`configureBackendApplication` 调用 `SwaggerModule.setup(API_DOCS_PATH, app, () => createOpenApiDocument(app, backendPort), { jsonDocumentUrl: "docs-json" })`，`backendPort` 取解析后的 `BACKEND_PORT`。验证：`GET /docs-json` 含 `/health`，`GET /docs` 返回 200 HTML。
- [x] 5.3 增加文档测试：`/docs-json` 含 `/health` 路径与响应 schema，`/docs` 返回 HTML；文档不包含 `fixture-secret`。验证：`pnpm --filter backend test` 通过，行覆盖率 ≥95%。
- [x] 5.4 同步 `apps/backend/README.md`、`CLAUDE.md`、`doc/architecture/current.md`、`openspec/config.yaml` 的文档说明；更新 Changeset。验证：文档与 `/docs` 路径一致，`pnpm exec openspec validate --all --strict` 通过。
- [x] 5.5 运行 `pnpm --filter backend test`、`check-types`、`lint`、`format`、`build`、`pnpm knip`，全部通过；用构建产物 curl `/docs-json` 与 `/docs`，记录到「验证记录」。

## 验证记录

- 2026-12-06，基线 `5a2cb72` + 本次工作树改动。
- `pnpm --filter backend test`：4 个测试文件、14 个用例通过；行覆盖率 100%（72/72），语句 100%，函数 100%，分支 87.03%；95% 行覆盖率门槛通过。
- 代码审查修复：headers-sent 分支补 5xx 错误日志；OpenAPI server 端口取 `BACKEND_PORT`；`invalidInput` 对 null 路径段回退安全文案；构建排除 `__tests__`；补生成 UUID 的日志关联、health schema 断言与文档同步。
- 代码审查后：HTTP 测试装配抽到 `src/__tests__/create-http-test-app.ts`；补访问日志与错误日志断言（请求 ID、状态、耗时、异常类名，不泄漏请求体）；删除重复的 health controller spec。
- `pnpm --filter backend check-types`、`lint`、`format`、`build`：退出码均为 0。
- `pnpm check:changesets`：输出 `Changeset 格式兼容当前 Release Action`，退出码 0。
- `pnpm knip`：退出码 0。
- `pnpm exec openspec validate --all --strict`：14 项通过，0 失败。
- 手工验证（`BACKEND_PORT=5055 pnpm --filter backend start:prod`，构建产物）：
  - `GET /health` → 200，`{"status":"ok","service":"backend"}`，响应头带新生成 UUID 的 `x-request-id`。
  - `GET /health` + `x-request-id: trace-fixture` → 响应头回显 `trace-fixture`。
  - `GET /missing` → 404，`{"statusCode":404,"code":"http_404","message":"请求无法处理","requestId":"..."}`，`requestId` 与响应头一致。
  - 验证后 `taskkill` 停止进程；使用构建产物而非 watch 模式，验证目标一致。
- Swagger 验证（同一构建产物）：`GET /docs-json` → 200，标题 `backend API`，包含 `/health`，server 为 `http://127.0.0.1:5055`，health 响应 schema 含 `status`/`service` 必填；`GET /docs` → 200，页面包含 `swagger-ui`。
- 文档 diff：backend README/CLAUDE/AGENTS、`doc/architecture/current.md`、`openspec/config.yaml`、`openspec/README.md`；新增 `.changeset/backend-skeleton.md`。

## Workflow follow-up

- 审查实现与验收记录后，按仓库流程归档本变更。
- 首个声明请求 schema 的业务路由接入时，通过 `catalog:backend` 引入 `zod`，复用全局 `StandardSchemaValidationPipe`。
