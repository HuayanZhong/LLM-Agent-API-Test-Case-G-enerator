# Design

## Context

当前 `apps/backend` 只有 `main.ts`、`app.module.ts`、`app.controller.ts` 与 `config.ts`，健康检查直接挂在根 controller 上。BFF 已经有一套可复用的边界做法：`bootstrap.ts` 装配、请求上下文中间件、全局异常过滤器与 `StandardSchemaValidationPipe`。本变更把同样的骨架落到 backend，但不跨 app 复用代码，也不引入数据库或业务接口。

约束：ESM 相对导入带 `.js` 后缀；NestJS 12；Vitest 行覆盖率 95%；不修改端口、监听地址、BFF、前端或桌面端。

## Goals / Non-Goals

**Goals:**

- 生产入口与 HTTP 测试共用同一套应用装配。
- 固定请求追踪、统一错误体与请求校验入口，后续业务路由直接沿用。
- 固定 backend 的模块目录：`src/modules/<domain>/`，`AppModule` 只做装配。

**Non-Goals:**

- 不做认证、CORS 或 OpenAPI 快照；Swagger 文档只描述内部契约，运行时生成。
- 不接数据库、MikroORM、LLM 或任何业务生成逻辑。
- 不修改 `BACKEND_PORT`、不把监听地址改为 `127.0.0.1`、不改 BFF 调用方式。
- 不新增 `zod` 或其他校验库；首个声明 schema 的业务路由出现时再引入。

## Decisions

### 1. 用 `configureBackendApplication(app)` 统一装配

`src/bootstrap.ts` 导出 `configureBackendApplication(app)`，负责请求上下文中间件、全局校验管道；异常过滤器通过 `AppModule` 的 `APP_FILTER` 注册。`main.ts` 只做四件事：解析配置、创建应用、调用装配、监听端口。HTTP 测试用 `Test.createTestingModule({ imports: [AppModule] })` 创建应用后调用同一函数，避免测试绕过生产装配。

替代方案：测试直接编译 `AppModule` 不调用装配。被否，因为会漏掉中间件和全局管道，测试通过但生产行为不同。

### 2. 请求上下文与异常过滤器照 BFF 模式实现，不抽共享包

backend 复制 BFF 的中间件与过滤器结构并按内部服务调整：`X-Request-Id` 复用或生成、`response.once("close")` 记录访问日志、`HttpAdapterHost` 处理已发送响应、500 只记录异常类名。两个 app 暂不共享代码，避免为一个尚未稳定的内部契约引入新的 workspace 包。

替代方案：新建 `@workspace/nest-http` 共享包。被否，因为当前只有两个消费者，且 BFF 面向浏览器、backend 面向 BFF，公开错误契约不同；出现第三个消费者或契约趋同时再提取。

### 3. 错误体留在 backend 本地，不进 `@workspace/types`

统一错误体 `{ statusCode, code, message, requestId, fields? }` 先在 `src/common/` 内定义。BFF 尚未调用 backend，也没有消费该错误体的代码；等 BFF↔backend 契约落地时再决定是否上移共享类型，避免现在把未使用的形状锁进 `@workspace/types`。

替代方案：直接复用 `@workspace/types` 的 `HttpErrorBody`。被否，因为 BFF 需要把 backend 错误映射成自己的公开错误，直接复用会让两层契约过早耦合。

### 4. 全局校验管道 + 本地 `invalidInput`，不引入 zod

在 `configureBackendApplication` 里注册 `StandardSchemaValidationPipe`，`exceptionFactory` 复用与 BFF 相同的字段提取逻辑：保留最多 20 条消息，`path` 只接受安全标识符，输出 `validation_failed` 与 `fields`。本变更没有生产路由声明 schema，测试用最小 Standard Schema 替身验证失败与成功路径。

替代方案：现在就加 `zod` 依赖。被否，因为首个业务路由尚未出现，依赖会在 knip 中缺少生产引用；等路由落地时通过 `catalog:backend` 引入。

### 5. 目录按 BFF 的层次固定

- `src/config/config.ts`：环境变量 schema 与 `loadConfig()`；`src/config/headers.ts`：`REQUEST_ID_HEADER`。
- `src/common/middleware/`、`src/common/exceptions/`、`src/common/filters/`：与 BFF 同名分层。
- `src/modules/health/controllers/health.controller.ts` + `health.module.ts` + `__tests__/`：迁移现有健康检查与测试。
- `src/modules/generation/generation.module.ts`：空模块占位，只写一句注释说明后续接入生成业务。
- `src/app.module.ts` 只 `imports` 上述模块，并注册 `APP_FILTER`。

替代方案：保留根级 `app.controller.ts`，业务模块以后再说。被否，因为后续每个领域都要重复决定目录，先固定结构成本更低。

### 7. Swagger 只描述内部契约

`src/config/openapi.ts` 用 `DocumentBuilder` 生成 `backend API` 文档，`configureBackendApplication` 调用 `SwaggerModule.setup(API_DOCS_PATH, app, () => createOpenApiDocument(app, backendPort), { jsonDocumentUrl: "docs-json" })`，server 地址取解析后的 `BACKEND_PORT`。先只覆盖 `GET /health`，响应 schema 放 `modules/health/dtos/health.schema.ts`，用普通 OpenAPI schema，不引入 zod；首个需要请求校验的业务路由出现时再统一。文档不加认证方案、不导出仓库快照，避免把内部服务契约当成公开契约。

替代方案：完整照搬 BFF 的 zod + `ApiJsonResponse` 装饰器。被否，因为当前只有 health 一个端点，新增 zod 与序列化拦截器超出骨架范围。

### 6. 保持现有监听方式

`main.ts` 继续 `app.listen(config.BACKEND_PORT)`，不改为 `127.0.0.1`。监听地址属于部署边界，等 BFF 真正调用 backend 时再单独决定；本变更只补应用骨架。

## Risks / Trade-offs

- **与 BFF 的边界代码重复** → 两个实现的错误体与日志字段可能漂移；当前用相同测试场景约束，等 BFF 接入 backend 时再评估共享包。
- **空的 generation 模块没有行为** → knip 会把它视为已使用（被 `AppModule` 引用），但目录本身是占位；若后续生成业务迟迟不落地，删除该模块并同步目录文档。
- **`X-Request-Id` 直接复用调用方值** → 日志字段可能来自任意字符串；结构化日志会转义，暂不额外校验，等出现多调用方时再限制格式与长度。
- **全局校验管道暂无生产路由使用** → 通过测试替身覆盖，真实路由接入时需重新确认 `@Body({ schema })` 与 pipe 的配合。
- **健康检查断言不变** → 迁移到 `modules/health` 后必须保留 `HealthResponse` 形状，避免 BFF 或部署探针失效。

## Migration Plan

1. 新增 `src/bootstrap.ts`、`src/common/`、`src/modules/`，迁移健康检查。
2. 调整 `main.ts` 与 `app.module.ts`，删除根级 `app.controller.ts` 与对应 spec。
3. 新增 HTTP 装配测试，覆盖健康检查、请求 ID、404/未知异常、校验失败。
4. 更新包级文档、系统现状页、OpenSpec 上下文与 Changeset。
5. 回滚：还原上述文件即可；不涉及数据库、外部状态或端口变化。

## Open Questions

- 何时把 backend 监听地址收紧到 `127.0.0.1`：等 BFF 实际发起后端调用、确认部署边界后再定，本变更不处理。
