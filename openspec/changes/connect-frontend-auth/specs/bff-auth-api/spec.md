## MODIFIED Requirements

### Requirement: 登出端点

BFF SHALL 提供 `POST /auth/logout`，删除请求头对应的本地会话。上游吊销 MUST 只作用于该会话。即使上游 Supabase 吊销失败，本地会话 MUST 仍被删除并返回 204；对不存在或已删除的 id 重复调用 MUST 同样返回 204（幂等）。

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

### Requirement: 会话续期

当已存会话的 Supabase access token 将在 60 秒内到期时，`GET /auth/session` MUST 使用该会话的 refresh token 续期并更新会话中保存的 token 与到期时间；续期失败 MUST 删除该会话并返回 401。续期 MUST NOT 改变会话 id。并发续期 MUST 按会话隔离与合并，只有上游身份与当前会话用户一致且会话仍有效时才允许更新凭证。

#### Scenario: 临近到期自动续期

- **WHEN** 会话的 access token 剩余有效期不足 60 秒，且 refresh token 仍有效
- **THEN** 查询返回 200，同一 `sessionId` 继续可用，会话保存的 access token 已更新

#### Scenario: refresh token 失效

- **WHEN** 刷新请求被 Supabase 拒绝（例如 refresh token 已吊销）
- **THEN** BFF 删除该会话并返回 401，之后的查询同样返回 401

#### Scenario: 并发续期

- **WHEN** 同一会话与不同用户的其他会话同时发起多条续期请求
- **THEN** 每个会话只发出一条上游刷新请求并仅使用自己的刷新结果

#### Scenario: 上游身份不匹配

- **WHEN** 刷新响应中的用户 ID 与会话身份不同
- **THEN** BFF 删除该会话，返回 401，并丢弃返回的凭证

#### Scenario: 退出先于续期完成

- **WHEN** 等待刷新响应期间本地会话已退出
- **THEN** BFF 丢弃新凭证并返回 401
