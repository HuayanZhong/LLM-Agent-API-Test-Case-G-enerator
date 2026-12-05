# Design

## Context

现状见 `proposal.md` 的 Why。与本设计相关的约束：

- BFF 只绑定 `127.0.0.1`，渲染进程通过不透明 `x-session-id` 访问；注册与重发是公开路由。
- 错误响应已统一为 `{ statusCode, code, message, requestId }`（`HttpErrorBody`），由全局 `HttpExceptionFilter` 输出；错误映射集中在 `modules/auth/mappers/auth-error.mapper.ts`。
- 前端已有 `signupErrorCode()` 读取公开 `code`，登录页已有 `REMEMBERED_EMAIL_KEY`（`interface-test-agent:last-email`）用于回填邮箱。
- 当前 Supabase 项目 `mailer_autoconfirm: false`，即邮箱确认开启。GoTrue 在这种配置下的行为：
  - `signUp` 对已确认账号返回 **200 + 混淆用户**（`identities` 为空数组），不返回 `user_already_exists`；只有 `mailer_autoconfirm: true` 时才返回 422。
  - `resend` 对未注册、已确认账号都返回 **200 `{}`**，不会返回 `user_not_found` / `email_already_confirmed`。

## Goals / Non-Goals

**Goals:**

- 已确认账号重复注册时，BFF 给出稳定公开码与可操作的界面。
- 保持成功响应、会话建立、登录与续期链路不变；不新增响应体字段。
- 中英文文案与自动化测试同步。

**Non-Goals:**

- 不引入 Supabase Admin API 或 service_role key。
- 不修改 Supabase 项目配置（邮箱确认、枚举保护）来换取错误码。
- 不改变重发接口的账号状态语义；上游不提供可区分信号，保持 204。
- 不改登录页、会话续期、桌面壳与 backend。

## Decisions

### D1：识别 GoTrue 的混淆响应，而不是依赖上游错误

- 备选：关闭邮箱确认让 `user_already_exists` 出现（会破坏验证码流程）；用 Admin API 查用户（引入 service_role，扩大权限面）；盲 204（无法提示）。
- 选择：`AuthService.register` 在 `signUp` 成功后检查 `user.identities`。`identities` 为空数组时判定为已确认账号的重复注册，抛出 `duplicateSignup()`。
- 依据：GoTrue 的 `obfuscatedSignupUser` 固定返回 `Identities: []`，真实新用户至少有 1 条 identity；已现场验证当前项目返回 200 且 `identities: 0`。
- 兜底：`identities` 缺失或不是数组时不做判定，保持 204，避免误伤新账号。

### D2：复用统一错误体，新增 code 而不是新字段

- 409 响应继续使用 `{ statusCode, code, message, requestId }`。
- 前端只依赖 `code` 分流，`message` 仅作兜底；上游原文与项目地址不回显。
- OpenAPI 通过现有 `standardSchema: httpErrorSchema` 描述新响应，不需要新 schema。

### D3：注册层统一映射，重发不新增失败码

- `toSignupSendException`：
  - `PublicHttpError` 原样返回，避免服务层识别结果被再次翻译成 502。
  - `user_already_exists` / `email_exists` 映射为 409 `email_already_registered`（兼容关闭邮箱确认的配置）。
- 删除 `email_already_confirmed` / `user_not_found` 的 resend 映射：当前 GoTrue 不会返回；保留会制造无法触发的契约。
- 重发保持 204；限流仍由 `toHttpException` 映射 429。

### D4：前端 409 时不进入冷却，只提供去登录

- 收到 `email_already_registered` 时：不启动倒计时、不锁定密码、不显示"验证码已发送"。
- 展示常驻提示与"去登录"动作；去登录前写入 `REMEMBERED_EMAIL_KEY`，登录页回填邮箱。
- 不提供重发动作：该 409 只对应已确认账号，Supabase 不会为其重发确认邮件。
- 修改邮箱时清空该提示。

### D5：错误码与文案分层

- BFF 提供稳定 `code` 与自有中文 `message`；前端按 `code` 走 `@workspace/i18n` 的 zh-CN / en-US 文案。
- 新增键：`emailAlreadyRegistered`、`emailAlreadyRegisteredDescription`、`goToLogin`。

## Risks / Trade-offs

- [依赖 GoTrue 未文档化形状] → 用 `identities` 为空识别重复；字段缺失时回退 204。Supabase 升级后在验收步骤中复验，并在代码注释与 README 标明依据。
- [邮箱确认配置差异] → 关闭邮箱确认时上游返回 `user_already_exists`，仍映射为 409；两种配置对外一致。
- [重发无法暴露状态] → 未注册/已确认邮箱的重发仍返回 204，前端只能提示"已受理，请查收"；这是上游限制，不伪造成功码。
- [账号存在性] → 注册接口对已确认账号暴露存在性，仅因 BFF 绑定回环地址、单机桌面使用可接受；重发接口不暴露。
- [日志与隐私] → 不把邮箱、验证码或上游错误正文写入日志；错误体只含稳定 `code` 与 BFF 文案。

## Migration Plan

- 无数据库或持久化迁移；BFF 与前端作为同一版本发布。
- 回滚：删除 `identities` 判定与 409 响应注解，恢复为 204；前端移除常驻提示。无需清理数据。
- 验收前置：用已确认账号调用 `POST /auth/register`，确认返回 409；用新邮箱确认仍返回 204。
