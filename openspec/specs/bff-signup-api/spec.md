# bff-signup-api Specification

## Purpose

定义 BFF 的邮箱密码注册、验证码重发和邮箱验证契约，使前端可以通过现有认证服务建立新账号，并在邮箱验证后建立与密码登录相同的 BFF 会话。

## Requirements

### Requirement: 邮箱注册

BFF SHALL 提供 `POST /auth/register`，接收邮箱与密码，受理后返回 204。公开响应 MUST NOT 泄漏账号状态或上游凭证。

#### Scenario: 发起注册

- **WHEN** 用户提交有效邮箱和密码
- **THEN** BFF 请求 Supabase 发起注册

#### Scenario: 注册输入或邮件策略拒绝请求

- **WHEN** Supabase 返回已知的密码、邮箱或发信限制错误
- **THEN** BFF 返回相应的 400 或 403 和稳定的公开提示码

### Requirement: 重发注册验证码

BFF SHALL 提供 `POST /auth/register/resend`，接收邮箱，受理后返回 204。

#### Scenario: 重发受限

- **WHEN** Supabase 拒绝过于频繁的重发
- **THEN** BFF 返回 429

### Requirement: 验证注册验证码

BFF SHALL 提供 `POST /auth/register/verify`，接收邮箱和八位数字验证码。成功 MUST 返回 200 和公开会话摘要，Supabase 凭证只存于 BFF。

#### Scenario: 验证码不可用

- **WHEN** 上游判定验证码无效或已过期
- **THEN** BFF 返回 400

#### Scenario: 验证成功

- **WHEN** 上游确认邮箱验证码
- **THEN** BFF 建立会话并返回会话 ID 和用户公开信息

### Requirement: 注册接口文档

BFF 的 OpenAPI SHALL 记录三条注册路由的成功响应和失败响应结构。注册错误 MUST 包含 HTTP 状态与消息，已知的可操作错误包含可选公开提示码。

#### Scenario: 客户端读取契约

- **WHEN** 消费者读取 BFF 的 OpenAPI
- **THEN** 可查询验证码的八位数字规则、会话摘要、失败状态和公开提示码
