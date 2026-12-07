# Proposal

## Why

`apps/backend` 目前只有 `GET /health`，启动装配、请求追踪、错误契约、校验入口和模块目录都没有固定。后续接口录入与用例生成会直接落在这个包；如果继续在 `main.ts` 和 `app.controller.ts` 上追加，会重复 BFF 已经解决过的问题：请求日志无法关联、异常细节可能泄漏、校验入口不统一。

本变更只补后端应用骨架，不做数据库、不接模型、不做业务接口。目的是让后续业务模块有一个可测试、可复用的落点。

## What Changes

- 抽出 `src/bootstrap.ts`：生产入口与 HTTP 测试共用同一套装配（请求上下文、全局校验、异常过滤），`main.ts` 只负责解析配置、创建应用、调用装配、监听端口。
- 新增 `src/common/`：
  - 请求上下文中间件：复用调用方传入的 `X-Request-Id`，缺失时生成 UUID；响应回写同一请求 ID，访问日志记录请求 ID、方法、路由、状态与耗时，不记录请求体。
  - 统一异常过滤器：错误响应为 `{ statusCode, code, message, requestId }`；校验错误额外带 `fields`；500 只返回稳定文案，不返回异常堆栈或内部信息。
- 全局启用 Nest 12 的 `StandardSchemaValidationPipe`，供后续 `@Body({ schema })` 路由直接使用；本变更不新增校验库依赖，测试用最小 Standard Schema 替身覆盖校验失败路径。
- 增加 Swagger 文档：`GET /docs` 提供 UI，`GET /docs-json` 提供 OpenAPI 文档；先覆盖 `GET /health`，新增 `@nestjs/swagger` 依赖。
- 目录整理：
  - `GET /health` 迁入 `src/modules/health/`。
  - 新增空的 `src/modules/generation/generation.module.ts` 作为后续生成模块的占位。
  - `AppModule` 只做模块装配，不再直接挂 controller。
- 测试：新增 HTTP 装配测试，覆盖健康检查、请求 ID 复用与生成、404/未知异常错误体、校验失败字段；保留现有配置测试。
- 文档同步：`apps/backend/README.md`、`CLAUDE.md`、`AGENTS.md`，`doc/architecture/current.md`，以及 `openspec/config.yaml` 的 `context`。

无破坏性变更：`GET /health` 的返回形状保持不变；backend 目前没有外部调用方，404/异常错误体变化不影响现有链路。

## Capabilities

### New Capabilities

- `backend-http-boundary`: backend 内部 HTTP 边界的健康检查、请求追踪、统一错误与请求校验入口。

### Modified Capabilities

无。现有主规格不包含 backend 的业务行为，本变更不修改认证、前端、桌面或 BFF 契约。

## Impact

- `apps/backend/src/`：新增 `bootstrap.ts`、`common/`、`modules/`，调整 `main.ts`、`app.module.ts`，移除根级 `app.controller.ts`。
- `apps/backend/package.json`：新增 `@nestjs/swagger`（`catalog:backend`）；不新增其他依赖。
- `apps/backend` 测试：新增 HTTP 装配测试，覆盖率仍需满足行覆盖率 95%。
- 文档：backend 三份包级文档、系统现状页、OpenSpec 上下文与活跃变更索引。
- 不涉及：数据库、MikroORM、LLM、BFF、前端、gRPC/SSE、监听地址与端口调整。
