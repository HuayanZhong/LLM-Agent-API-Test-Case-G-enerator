# bff-http-boundary Specification

## Purpose

定义浏览器和 Electron 渲染进程依赖的 BFF HTTP 边界。该边界约束公开响应、错误反馈、请求追踪和路由访问策略，便于新增业务接口时沿用同一份可验证的契约。

## Requirements

### Requirement: 公开响应遵循端点契约

BFF 的成功 JSON 响应 SHALL 符合对应端点的公开 schema。认证成功响应 MUST 仅包含公开会话字段。发码、重发和退出成功时 MUST 返回 HTTP 204 空响应。OpenAPI SHALL 描述实际成功与错误响应。

#### Scenario: 登录或验证码确认成功

- **WHEN** 登录或注册验证建立会话
- **THEN** 响应为 200，顶层提供 `sessionId` 与 `user`，且不返回上游凭证或原始会话对象

#### Scenario: 无响应体的成功操作

- **WHEN** 发码、重发或幂等退出返回成功
- **THEN** BFF 返回 204，响应体为空

#### Scenario: 服务端生成的公开数据不符合约定

- **WHEN** 输出缺少响应契约规定的必填字段或字段类型不符
- **THEN** BFF 返回统一的公开 500 错误，且不发送部分成功数据或内部校验信息

### Requirement: HTTP 错误支持稳定处理

BFF 的 HTTP API 错误 SHALL 返回 `statusCode`、`code`、`message` 和 `requestId`。请求字段校验错误 MUST 额外返回 `fields`，列表条目提供可公开的 `path` 和字段错误 `code`。校验错误中的字段路径 MUST 经过清洗：空值、缺少键的对象段或不符合标识符格式的路径 MUST 回退为安全提示，不得导致 500。响应头已发出后发生的异常 MUST NOT 改写已发送内容；未预期的 5xx 仍 MUST 记录错误日志。现有错误状态、注册公开错误码和 `message` 的兼容形状 MUST 继续可用。

#### Scenario: 输入未通过字段校验

- **WHEN** 登录请求中的邮箱字段格式非法
- **THEN** BFF 返回 400 和 `validation_failed`，且 `fields` 包含指向 `email` 的条目
- **AND** BFF 不调用认证上游

#### Scenario: 保留注册界面已识别的错误

- **WHEN** 上游判定注册密码不符合要求，或该项目关闭了注册
- **THEN** BFF 分别返回 400 与 `weak_password`，或 403 与 `signup_disabled`
- **AND** 前端使用这些公开错误码给出当前语言的提示

#### Scenario: 注册重复状态可分流

- **WHEN** 注册邮箱已确认存在
- **THEN** BFF 返回 409 与 `email_already_registered`
- **AND** 前端按公开错误码展示当前语言提示与去登录动作

#### Scenario: 前端收到未识别的字段或错误码

- **WHEN** BFF 返回当前前端版本不认识的字段或错误码
- **THEN** 前端基于 HTTP 状态和已有本地化兜底展示反馈，并恢复用户的提交操作

#### Scenario: 未知服务端异常

- **WHEN** 应用处理 HTTP 路由时抛出未知异常
- **THEN** BFF 返回 500 和 `internal_error`，响应包含可定位的请求 ID，且不返回异常堆栈、上游原始正文或凭证

#### Scenario: 校验路径包含空值段

- **WHEN** 自定义校验 schema 返回的字段路径包含 null、缺少键的对象段或不符合标识符格式的路径
- **THEN** BFF 返回 400 和 `validation_failed`，对无法安全展示的路径使用通用提示，不返回 500

#### Scenario: 响应头已发送后抛错

- **WHEN** 路由在响应头发出后抛出未预期异常
- **THEN** 已发送的状态和响应体保持不变，BFF 记录 5xx 错误日志，不改写响应

### Requirement: HTTP 请求可通过请求 ID 追踪

BFF SHALL 为请求生成请求 ID，以 `X-Request-Id` 响应头返回，并在访问日志中记录同一 ID、方法、状态和耗时。允许的渲染来源 MUST 能读取该头。日志 MUST 排除认证请求体、会话 ID 和上游凭证。

#### Scenario: 会话守卫拒绝请求

- **WHEN** 缺少有效会话的客户端调用受保护的路由
- **THEN** 401 响应头、错误响应体和对应完成日志包含同一请求 ID

#### Scenario: 两种允许来源读取追踪信息

- **WHEN** 来自 `http://localhost:3000` 或 `app://bundle` 的渲染进程收到跨源响应
- **THEN** 浏览器可读取响应的 `X-Request-Id`，现有 Origin 白名单与凭据模式保持有效

### Requirement: 应用路由默认校验会话

BFF 应用路由 SHALL 默认要求有效会话。健康检查、登录、三条邮箱注册路由和幂等退出 MUST 声明公开访问策略。无效会话访问受保护路由时 MUST 返回统一的 401 与 `session_invalid`。

#### Scenario: 新受保护路由缺少会话

- **WHEN** 客户端在未提供有效会话的情况下调用未声明公开访问的应用路由
- **THEN** BFF 返回 401，路由处理逻辑没有运行，且响应无法区分会话是缺失、未知或已过期

#### Scenario: 匿名继续使用公开入口

- **WHEN** 客户端未携带会话访问健康检查、提交合法的登录或注册请求，或请求幂等退出
- **THEN** 公开路由按自己的契约处理请求，幂等退出仍返回 204

### Requirement: 收到终止信号时优雅关闭

BFF 进程 SHALL 在启动时启用关闭钩子。收到 `SIGTERM` 或 `SIGINT` 时 MUST 停止接收新连接、等待在途请求完成并执行已注册的关闭生命周期，再退出进程。MUST NOT 直接中断在途的会话续期或登出请求。

#### Scenario: 收到 SIGTERM

- **WHEN** 运行中的 BFF 进程收到 `SIGTERM`
- **THEN** 进程运行关闭钩子并在在途请求完成后退出
