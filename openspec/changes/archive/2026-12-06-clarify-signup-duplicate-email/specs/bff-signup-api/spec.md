# Spec Delta

## MODIFIED Requirements

### Requirement: 邮箱注册

BFF SHALL 提供 `POST /auth/register`，接收邮箱与密码。新邮箱受理后返回 204；已确认邮箱重复注册时 MUST 返回 409 和稳定公开错误码 `email_already_registered`。邮箱确认开启时上游以混淆用户返回成功，BFF MUST 通过空的 `identities` 识别该情况。公开响应 MUST NOT 包含上游凭证。

#### Scenario: 发起注册

- **WHEN** 用户提交有效邮箱和密码，且该邮箱尚未注册
- **THEN** BFF 请求 Supabase 发起注册，成功后返回 204

#### Scenario: 已确认邮箱重复注册

- **WHEN** Supabase 返回 `identities` 为空的混淆用户，或返回 `user_already_exists` / `email_exists`
- **THEN** BFF 返回 409 和 `email_already_registered`，提示文案由 BFF 提供，不回显上游原文

#### Scenario: 注册输入或邮件策略拒绝请求

- **WHEN** Supabase 返回已知的密码、邮箱或发信限制错误
- **THEN** BFF 返回相应的 400 或 403 和稳定的公开提示码

### Requirement: 重发注册验证码

BFF SHALL 提供 `POST /auth/register/resend`，接收邮箱。上游受理后返回 204；邮箱未确认、已确认或未注册时上游都可能返回成功，BFF MUST 保持 204，MUST NOT 借重发响应暴露账号状态。

#### Scenario: 重发受理

- **WHEN** 上游接受重发请求
- **THEN** BFF 返回 204

#### Scenario: 重发受限

- **WHEN** Supabase 拒绝过于频繁的重发
- **THEN** BFF 返回 429

### Requirement: 注册接口文档

BFF 的 OpenAPI SHALL 记录三条注册路由的成功响应和失败响应结构。注册错误 MUST 包含 HTTP 状态与消息，已知的可操作错误包含可选公开提示码，包括注册重复对应的 409。

#### Scenario: 客户端读取契约

- **WHEN** 消费者读取 BFF 的 OpenAPI
- **THEN** 可查询验证码的八位数字规则、会话摘要、失败状态、注册 409 响应和公开提示码
