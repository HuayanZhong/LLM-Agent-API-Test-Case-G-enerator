# Proposal

## Why

BFF 已经具备 Supabase Auth 客户端、内存会话表与 `signIn` / `refresh` / `signOut` 领域方法，但对外只有 `GET /health`。渲染进程目前只能拿前端校验加固定延时假装登录，真实链路（渲染进程 → BFF → Supabase Auth）缺一个 HTTP 出口。会话 id 的传递方式、会话校验、输入校验与错误语义如果留到前端接线时再一并决定，前后端会各自演化出不同的契约，因此先把 BFF 侧的端点和契约定死。

## What Changes

- 新增 `modules/auth/auth.controller.ts`，暴露三个端点：
  - `POST /auth/login`：请求体 `{ email, password }`，成功后返回 `AuthSession`（`{ sessionId, user }`）
  - `GET /auth/session`：凭 `x-session-id` 头返回 `AuthSession`
  - `POST /auth/logout`：凭 `x-session-id` 头删除本地会话，返回 204
- 渲染进程与 BFF 之间的会话凭证使用自定义请求头 `x-session-id`（不透明会话 id），不使用 Bearer、不使用 cookie。Supabase 的 access / refresh token 仍只在 BFF 进程内流转。
- `GET /auth/session` 在 access token 临近到期时用 refresh token 续期；续期失败即删除会话并返回 401。`SessionStore` 因此新增 `update(id, tokens)`。
- 入参校验使用 NestJS 12 内置的 `StandardSchemaValidationPipe` + Zod schema（`zod` 已在 `backend` catalog，BFF 直接引用），不引入 `class-validator` / `class-transformer`。全局 pipe 在 `main.ts` 注册，`@Body({ schema })` 在 controller 绑定。
- `main.ts` 开启 CORS，只放行桌面端两个源：`http://localhost:3000`（开发态）与 `app://bundle`（生产态），不允许凭据模式。
- 新增认证错误映射（controller 层）：DTO 校验失败 400、凭据错误 401、邮箱未验证 403、Supabase 限流 429、上游不可达 503、会话缺失或过期 401。
- **不新增**前端接线、注册 / 验证码端点、backend 调用、限流与会话持久化；前端登录页保持现有演示行为。

## Capabilities

### New Capabilities

- `bff-auth-api`: BFF 对渲染进程暴露的认证 HTTP 契约——登录、会话查询、登出三个端点的请求/响应形状、会话凭证传递方式、会话有效期与刷新语义、输入校验与错误状态码。

### Modified Capabilities

无。`login-page` 与 `register-page` 描述的是前端页面行为，本次不改前端；`shared-types` 已有的 `AuthUser` / `AuthSession` 形状不变，端点直接复用。

## Impact

- 代码：`apps/bff/src/`（`main.ts` 增加全局 pipe 与 CORS，新增 `modules/auth/auth.controller.ts`、`auth.schema.ts`、`auth-error.mapper.ts`、`session.guard.ts` 与对应测试；`session-store.ts` 增加 `update`）
- 依赖：`apps/bff/package.json` 新增 `"zod": "catalog:backend"`；`zod` 版本已在 catalog，不改 `pnpm-workspace.yaml`
- 配置：`main.ts` 的 CORS 白名单以常量形式写在 BFF 侧，不新增环境变量；`turbo.json` 与 `.env.example` 不变
- 文档：`apps/bff/README.md`、`apps/bff/CLAUDE.md`、`apps/bff/AGENTS.md`；根 `README.md` / `CLAUDE.md` / `AGENTS.md` 与 `openspec/config.yaml` 的“尚未暴露认证端点”描述
- 不涉及：frontend、desktop、backend、数据库、Supabase 远端配置、Compose / Docker
