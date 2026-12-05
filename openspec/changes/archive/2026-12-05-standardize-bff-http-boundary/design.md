# Design

## Context

[提案](proposal.md)对应当前 `apps/bff` 的七个业务和健康路径。认证 controller 已显式裁剪会话响应，Zod schema 用于 Swagger，HTTP 测试手动注册校验 pipe。前端工作台根据 401 清理本地会话，注册表单按公开 `code` 和 HTTP 状态取本地化文案。

现行续期和退出规则见[会话差量](../connect-frontend-auth/specs/bff-auth-api/spec.md)，注册响应见[注册差量](../connect-frontend-registration/specs/bff-signup-api/spec.md)。当前计划叠加 [HTTP 边界规格](specs/bff-http-boundary/spec.md)。

## Goals / Non-Goals

**Goals**

- 生产入口、HTTP 集成测试采用相同装配，Swagger JSON 与导出工具继续共享文档生成入口。
- 明确请求 ID、访问日志、默认鉴权、输入验证和响应校验各自所在层次。
- 保持前后端滚动更新期间的认证兼容性，补足可以重复执行的契约验证。

**Non-Goals**

- 会话存储迁移、续期失败语义调整和独立发布产物修复各有自己的变更边界。
- gRPC、SSE、业务接口和远程部署属于后续工作台链路。

## Decisions

### 1. 共用 HTTP 应用装配

`src/bootstrap.ts` 提供接收 Nest 应用实例的装配函数，负责请求中间件、CORS、Standard Schema 校验和 Swagger 挂载。生产 `main.ts` 创建容器、应用装配并监听，HTTP 测试使用 `TestingModule` 覆盖认证替身，再调用同一个装配函数。应用模块用 `APP_GUARD`、`APP_FILTER` 和 `APP_INTERCEPTOR` 提供需要注入依赖的全局组件。OpenAPI 导出脚本与运行时共用纯文档生成函数，通过不同入口决定是否监听。

```text
main.ts / HTTP 集成测试
  -> bootstrap.ts
  -> 请求上下文与访问日志
  -> 会话 Guard
  -> Standard Schema 入参 Pipe
  -> Controller / Service
  -> 公开响应序列化

HTTP 异常 -> 全局异常过滤器 -> 公开错误 + 请求 ID
```

继续让测试手动配置会形成第二套启动路径。共用函数能让测试校验真实 CORS 和 Swagger 行为，也保留测试覆盖 provider 与自行关闭应用的能力。

### 2. 按端点序列化公开响应

复用 NestJS 12 的 `StandardSchemaSerializerInterceptor`，按全局 provider 注册且不给默认 schema。JSON 路由用 `@ApiJsonResponse(description, schema)` 同时声明运行时序列化与 OpenAPI 契约，两者引用同一个既有 Zod schema，避免注解漂移。首批接入登录、验证码验证、会话查询和健康检查。认证仍在 controller 或会话服务显式构造公开对象，序列化再检查输出契约。

统一 `{ data }` 包装会改变现有调用方读取 `sessionId` 和 `user` 的方式。按端点声明能直接保证现有响应形状，并允许空响应和未来流式路由独立定义协议。

### 3. 先统一错误形状，再接前端字段反馈

在现有 `StandardSchemaValidationPipe` 配置 `exceptionFactory`，使用 Standard Schema issue 的字段路径生成结构化的 `fields`。保留原有校验消息数组，字段错误使用稳定短码。过滤器根据已知状态和业务错误映射公开字段，保留已公开的注册码，把未知异常和输出校验错误映射为安全的 `internal_error`。日志使用安全的异常分类和请求 ID，避免把任意异常消息、请求数据或上游正文直接写出。

继续使用实际 HTTP 状态做传输语义。登录凭据错误、会话无效、请求格式错误、限流和上游不可用使用不同的公开语义。注册密码、邮箱政策与关闭注册继续保留已有细粒度码。前端从 ky 的 `HTTPError.data` 安全解析字段和错误码，只映射表单内的已知字段，其他情况走已有状态判断及双语提示。

```json
{
  "statusCode": 400,
  "code": "validation_failed",
  "message": ["email: 邮箱地址无效"],
  "requestId": "2a9c645e-f081-4c3f-aec0-50148e00f7dd",
  "fields": [{ "path": "email", "code": "invalid_value" }]
}
```

直接依靠 Nest 默认消息会使前端解析文案。直接迁移另一种错误 envelope 会使前后端需要同时更新。增量契约让新前端也能处理旧版 BFF 缺少新增字段的情况。

### 4. 在 Guard 前建立追踪，显式声明公开路由

中间件生成服务端请求 ID 并设置 `X-Request-Id`，CORS 通过 `exposedHeaders` 让两个既有来源读取。响应结束或连接提前关闭时，访问日志只记录一次，字段采用请求 ID、方法、状态、耗时和可用的路由模板。对未匹配请求使用固定分类，原始 URL 查询、认证请求体和凭证均排除。拦截器在 Guard 之后，单用拦截器采集耗时会漏掉前置拒绝。

将现有会话 Guard 在 `AppModule` 注册为 `APP_GUARD`。复用现有会话读取和无效判断，使用 route 元数据声明公开处理器。健康检查、登录、注册起始／重发／确认和退出采用公开策略，`GET /auth/session` 继续受保护。退出沿用自行读取可选会话 ID 的幂等语义。Swagger UI 和 JSON 是回环监听上的文档入口，CORS 预检由 CORS 中间件处理，在真实 HTTP 测试覆盖这些入口。

### 文件落点

| 文件或目录 | 实现职责 |
| --- | --- |
| `apps/bff/src/main.ts`、`apps/bff/src/bootstrap.ts` | 监听与 HTTP 装配 |
| `apps/bff/src/common/` | 请求上下文、访问日志、异常过滤、公开错误与成功响应契约 |
| `apps/bff/src/modules/auth/` 与 `modules/health/` | 公开路由声明、响应 schema 绑定、认证错误映射 |
| `apps/bff/src/config/cors.ts`、`config/openapi.ts` | 暴露请求 ID，生成与真实响应对应的接口文档 |
| `apps/frontend/src/features/auth/auth-api.ts` 与登录、注册表单 | 解析错误码和字段，处理旧 BFF 或未知码的回退 |

## Risks / Trade-offs

- 旧版前端使用成功体顶层字段和注册码。用兼容快照及 HTTP 回归校验两者。
- 全局 Guard 的公开标记漏配会直接阻断注册或退出。用现有所有公开入口和一个默认受保护的测试路由做矩阵回归。
- 输出校验会把代码错误变成 500。用集成测试覆盖额外字段裁剪、必填字段缺失和 204 空体。
- 错误处理可能泄露输入或上游内容。测试注入带敏感标记的模拟错误，断言响应和日志的公开边界。

## Migration Plan

BFF 先增量返回错误字段和响应头，前端再开始读取。旧客户端仍按原状态码和成功体工作，新客户端对缺少结构化字段的旧响应按原逻辑回退。回滚任一应用时保留这套兼容路径。
