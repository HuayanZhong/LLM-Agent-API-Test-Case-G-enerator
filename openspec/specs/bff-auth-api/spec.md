# bff-auth-api Specification

## Purpose

定义 BFF 对渲染进程暴露的认证 HTTP 契约：登录、会话查询与登出，确定不透明会话凭证的传递方式、有效期与刷新语义，并约束错误状态码、输入校验与跨源范围。

## Requirements

### Requirement: 登录端点

BFF SHALL 提供 `POST /auth/login`，接收 JSON 请求体并返回公开形状 `AuthSession`（`sessionId` 与 `user`）。成功时 MUST 以 200 返回并创建 BFF 进程内会话；响应 MUST NOT 包含 Supabase access token、refresh token 或原始 Supabase 会话对象。

#### Scenario: 凭据正确

- **WHEN** 渲染进程提交已注册且密码正确的邮箱与密码
- **THEN** BFF 返回 200，响应体含新生成的 `sessionId` 与该用户的 `id`、`email`，且不含任何 token 字段

#### Scenario: 凭据错误

- **WHEN** 渲染进程提交的邮箱不存在或密码错误
- **THEN** BFF 返回 401，响应体不区分“邮箱不存在”与“密码错误”，也不创建会话

#### Scenario: 请求体不合法

- **WHEN** 请求体缺少字段、字段类型错误或不是合法 JSON
- **THEN** BFF 返回 400，且不调用 Supabase

### Requirement: 会话查询端点

BFF SHALL 提供 `GET /auth/session`，从 `x-session-id` 请求头读取不透明会话 id。命中有效会话时 MUST 以 200 返回与登录相同的 `AuthSession`；id 缺失、未知或已过期时 MUST 返回 401，且响应 MUST NOT 透露该 id 是否存在过。

#### Scenario: 有效会话

- **WHEN** 渲染进程携带登录时拿到的 `x-session-id` 请求该端点
- **THEN** BFF 返回 200，`sessionId` 与请求头一致，`user` 与登录时一致

#### Scenario: 缺少或未知会话 id

- **WHEN** 请求未携带 `x-session-id`，或携带的是随机字符串
- **THEN** BFF 返回 401，响应体不说明会话是缺失、未知还是已过期

#### Scenario: 空闲超时

- **WHEN** 某个会话连续 24 小时没有任何请求
- **THEN** 之后的查询返回 401，该会话从 BFF 内存中移除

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

### Requirement: 会话凭证与生命周期

渲染进程 MUST 通过 `x-session-id` 请求头携带会话凭证；该凭证 MUST 是不透明随机串，不得编码用户信息、Supabase token 或可推导的序号。会话 MUST 在连续 24 小时无访问后失效，并在 BFF 进程重启后全部失效。BFF MUST NOT 使用浏览器 cookie 维护该会话。

#### Scenario: 凭证不透明

- **WHEN** 检查登录响应中的 `sessionId`
- **THEN** 它是定长的随机串，不含邮箱、用户 id 或任何 token 片段

#### Scenario: 进程重启

- **WHEN** BFF 进程重启后，渲染进程用重启前拿到的 id 查询会话
- **THEN** BFF 返回 401，不恢复旧会话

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

### Requirement: 登录输入校验

`POST /auth/login` MUST 校验请求体：`email` 必填且符合邮箱格式，`password` 必填且至少 6 位。校验失败 MUST 返回 400，并给出可定位到字段的错误消息，且 MUST NOT 调用 Supabase。

#### Scenario: 邮箱格式错误

- **WHEN** 请求体中的 `email` 缺少 `@` 或域部分
- **THEN** BFF 返回 400，错误消息指向 `email` 字段

#### Scenario: 密码过短

- **WHEN** 请求体中的 `password` 少于 6 位
- **THEN** BFF 返回 400，错误消息指向 `password` 字段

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

### Requirement: 跨源访问范围

BFF MUST 仅对 `http://localhost:3000`（开发态渲染进程）与 `app://bundle`（打包态渲染进程）两个 Origin 授予跨源访问，且 MUST NOT 启用凭据模式；其他 Origin 的预检请求 MUST NOT 获得 CORS 授权。

#### Scenario: 允许的 Origin

- **WHEN** 渲染进程从 `http://localhost:3000` 或 `app://bundle` 发起带 `x-session-id` 的请求
- **THEN** 预检通过，响应携带与请求 Origin 匹配的 CORS 头

#### Scenario: 其他 Origin

- **WHEN** 来自其他 Origin 的页面发起预检
- **THEN** 响应不授予跨源访问，该页面无法读取认证响应
