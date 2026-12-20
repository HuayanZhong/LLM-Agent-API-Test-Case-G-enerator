# Spec Delta

## ADDED Requirements

### Requirement: 收到终止信号时优雅关闭

BFF 进程 SHALL 在启动时启用关闭钩子。收到 `SIGTERM` 或 `SIGINT` 时 MUST 停止接收新连接、等待在途请求完成并执行已注册的关闭生命周期，再退出进程。MUST NOT 直接中断在途的会话续期或登出请求。

#### Scenario: 收到 SIGTERM

- **WHEN** 运行中的 BFF 进程收到 `SIGTERM`
- **THEN** 进程运行关闭钩子并在在途请求完成后退出

## MODIFIED Requirements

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
