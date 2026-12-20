# Spec Delta

## MODIFIED Requirements

### Requirement: 邮箱注册

BFF SHALL 提供 `POST /auth/register`，接收邮箱与密码。新邮箱受理后返回 204；已确认邮箱重复注册时 MUST 返回 409 和稳定公开错误码 `email_already_registered`。邮箱确认开启时上游以混淆用户返回成功，BFF MUST 通过空的 `identities` 识别该情况。上游以弱密码错误拒绝注册时 MUST 返回 400 和稳定公开错误码 `weak_password`，不得因 SDK 将弱密码错误转为专门的错误类型而回落为 502。公开响应 MUST NOT 包含上游凭证。

#### Scenario: 发起注册

- **WHEN** 用户提交有效邮箱和密码，且该邮箱尚未注册
- **THEN** BFF 请求 Supabase 发起注册，成功后返回 204

#### Scenario: 已确认邮箱重复注册

- **WHEN** Supabase 返回 `identities` 为空的混淆用户，或返回 `user_already_exists` / `email_exists`
- **THEN** BFF 返回 409 和 `email_already_registered`，提示文案由 BFF 提供，不回显上游原文

#### Scenario: 注册输入或邮件策略拒绝请求

- **WHEN** Supabase 返回已知的密码、邮箱或发信限制错误
- **THEN** BFF 返回相应的 400 或 403 和稳定的公开提示码

#### Scenario: 弱密码错误来自真实上游类型

- **WHEN** Supabase 以弱密码错误拒绝注册请求，SDK 将其表示为弱密码错误类型而不是通用 API 错误
- **THEN** BFF 返回 400 和公开码 `weak_password`，而不是 502
