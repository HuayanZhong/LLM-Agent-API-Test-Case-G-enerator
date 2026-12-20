# backend-http-boundary Specification

## Purpose

定义 backend 内部 HTTP 边界：健康检查、请求追踪、统一错误响应与请求体校验入口，供 BFF 后续安全调用。

## Requirements

### Requirement: 健康检查保持公开可用

backend SHALL 提供不要求认证的 `GET /health`，返回 `{"status":"ok","service":"backend"}`。健康检查 MUST 继续作为进程存活探针，不依赖数据库或下游服务。

#### Scenario: 健康检查成功

- **WHEN** 客户端请求 `GET /health`
- **THEN** 返回 HTTP 200 和 `{"status":"ok","service":"backend"}`

### Requirement: HTTP 响应可通过请求 ID 追踪

backend SHALL 在每个 HTTP 响应的 `X-Request-Id` 头返回请求 ID。请求已带非空 `X-Request-Id` 时 MUST 复用该值，否则 MUST 生成新的 UUID。访问日志 MUST 记录同一请求 ID、方法、路由、状态码与耗时，且 MUST NOT 记录请求体。

#### Scenario: 复用调用方请求 ID

- **WHEN** 请求携带 `X-Request-Id: trace-fixture`
- **THEN** 响应头 `X-Request-Id` 为 `trace-fixture`
- **AND** 对应访问日志记录同一 ID

#### Scenario: 缺失请求 ID 时生成

- **WHEN** 请求未携带 `X-Request-Id`
- **THEN** 响应头返回一个新生成的 UUID
- **AND** 对应访问日志记录同一 UUID

### Requirement: HTTP 错误返回统一错误体

backend 的错误响应 SHALL 包含 `statusCode`、`code`、`message` 与 `requestId`。请求校验失败 MUST 额外包含 `fields`，每项提供 `path` 与 `code`。未匹配路由 MUST 返回 404 与 `http_404`。未知异常 MUST 返回 500 与 `internal_error`，且 MUST NOT 返回异常堆栈、内部 message 或上游正文。

#### Scenario: 未匹配路由

- **WHEN** 客户端请求不存在的路由
- **THEN** 返回 404，响应体包含 `code: "http_404"` 与可关联的 `requestId`

#### Scenario: 未知异常

- **WHEN** 路由处理抛出未分类异常
- **THEN** 返回 500 与 `code: "internal_error"`
- **AND** 响应体不包含异常 message 或堆栈

### Requirement: 请求体按声明 schema 校验

声明请求 schema 的路由 SHALL 由全局校验管道校验请求体。校验失败 MUST 返回 400 与 `code: "validation_failed"`，`fields` 指向失败字段，且路由处理 MUST NOT 执行。

#### Scenario: 请求体不合法

- **WHEN** 请求体不符合路由声明的 schema
- **THEN** 返回 400、`validation_failed`，`fields` 包含失败字段的 `path`
- **AND** 路由处理没有执行

#### Scenario: 请求体合法

- **WHEN** 请求体符合路由声明的 schema
- **THEN** 路由处理正常执行并返回成功响应

### Requirement: 提供内部 API 文档

backend SHALL 暴露 `GET /docs` 的 Swagger UI 和 `GET /docs-json` 的 OpenAPI 文档。文档 MUST 至少描述 `GET /health` 的响应；MUST NOT 包含请求体、凭证或上游细节。

#### Scenario: 读取 OpenAPI 文档

- **WHEN** 客户端请求 `GET /docs-json`
- **THEN** 返回包含 `/health` 路径与健康响应 schema 的 OpenAPI 文档

#### Scenario: 打开 Swagger UI

- **WHEN** 客户端请求 `GET /docs`
- **THEN** 返回 HTTP 200 和 Swagger UI 页面

### Requirement: 服务只监听本机回环地址

backend SHALL 默认只绑定 `127.0.0.1`，使 `/health`、`/docs`、`/docs-json` 与内部路由不被局域网访问，与 BFF 的监听约束一致。MUST NOT 默认监听所有网卡。

#### Scenario: 默认启动仅本机可达

- **WHEN** 以默认配置启动 backend
- **THEN** 服务只接受来自本机回环地址的连接

### Requirement: 收到终止信号时优雅关闭

backend 进程 SHALL 在启动时启用关闭钩子。收到 `SIGTERM` 或 `SIGINT` 时 MUST 停止接收新连接、等待在途请求完成并执行已注册的关闭生命周期，再退出进程。MUST NOT 直接中断在途请求。

#### Scenario: 收到 SIGTERM

- **WHEN** 运行中的 backend 进程收到 `SIGTERM`
- **THEN** 进程运行关闭钩子并在在途请求完成后退出
