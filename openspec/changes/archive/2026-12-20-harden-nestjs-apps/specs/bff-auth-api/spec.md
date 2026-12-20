# Spec Delta

## MODIFIED Requirements

### Requirement: 登出端点

BFF SHALL 提供 `POST /auth/logout`，删除请求头对应的本地会话。上游吊销 MUST 只作用于该会话。即使上游 Supabase 吊销失败，本地会话 MUST 仍被删除并返回 204；对不存在或已删除的 id 重复调用 MUST 同样返回 204（幂等）。上游吊销请求 MUST 受有限超时约束，超时后 MUST 仍删除本地会话并返回 204。

#### Scenario: 正常登出

- **WHEN** 渲染进程携带有效 `x-session-id` 请求登出
- **THEN** BFF 返回 204，此后用同一 id 查询会话得到 401

#### Scenario: 重复登出

- **WHEN** 渲染进程对已登出的 id 再次请求登出
- **THEN** BFF 仍返回 204，不产生错误响应

#### Scenario: 上游吊销失败

- **WHEN** Supabase 吊销请求返回错误状态或网络失败
- **THEN** BFF 仍返回 204 并删除本地会话，不把上游失败暴露给渲染进程

#### Scenario: 同一用户存在其他会话

- **WHEN** 用户在一个窗口退出，且同账号还有其他会话
- **THEN** 其余会话的上游凭证继续有效

#### Scenario: 上游吊销超时

- **WHEN** Supabase 吊销请求在超时上限内没有响应
- **THEN** BFF 仍删除本地会话并返回 204，不把超时暴露给渲染进程

### Requirement: 认证错误状态码

认证失败 MUST 按可区分状态码返回：凭据错误 401、邮箱未验证 403、上游触发限流 429、上游不可达或超时 503。访问认证上游的请求 MUST 受有限超时约束，不得无限等待；超时 MUST 按上游不可达处理。错误响应 MUST NOT 暴露 Supabase 原始错误文本、项目地址或内部调用凭证。

#### Scenario: 邮箱未验证

- **WHEN** 邮箱与密码正确但 Supabase 报告该邮箱尚未验证
- **THEN** BFF 返回 403，消息说明需要先验证邮箱

#### Scenario: 上游限流

- **WHEN** Supabase 对登录请求返回限流错误
- **THEN** BFF 返回 429，消息说明请求过于频繁

#### Scenario: 上游不可达

- **WHEN** 请求 Supabase 时网络失败或超时
- **THEN** BFF 返回 503，响应体不含 Supabase 地址或内部凭证

#### Scenario: 上游请求超时

- **WHEN** Supabase 在超时上限内没有响应登录、注册或验证码校验请求
- **THEN** BFF 返回 503 `auth_unavailable`，响应体不含 Supabase 地址或内部凭证
- **AND** 会话续期请求超时按「会话续期」要求删除会话并返回 401
