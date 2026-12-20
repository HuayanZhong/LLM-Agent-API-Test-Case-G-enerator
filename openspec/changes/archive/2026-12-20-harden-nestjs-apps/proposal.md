# Proposal

## Why

对 `apps/backend` 与 `apps/bff` 按已安装的 NestJS 官方技能做了一轮审查，确认 26 条问题。模块划分、控制器/服务边界、全局校验与异常过滤器、OpenAPI 与测试装配本身符合技能要求；但在真实 Supabase 错误路径、上游调用可靠性、验证错误路径处理、优雅关闭与日志、测试覆盖和几处文档状态上仍与技能和既有规格不一致，其中 `weak_password` 被误映射为 502、上游调用无超时、BFF 校验路径遇 `null` 崩溃属于契约级缺陷。趁业务模块尚未接入，先把边界与测试补齐。

## What Changes

- **BFF 上游错误映射修复**：处理 `AuthWeakPasswordError`（`isAuthWeakPasswordError`）映射为 400 `weak_password`；统一映射逻辑：控制器只做事一次服务调用，服务层抛出映射后的 `PublicHttpError`（`register` 直接抛 `duplicateSignup()`，反之不再返回布尔重复信号），校验错误 OTP 纳入映射层。
- **BFF 上游超时**：给 Supabase 客户端注入带 `AbortSignal.timeout` 的 `fetch`，登出的原始 `fetch` 同样带超时；`TimeoutError`/`AbortError` 统一映射为 503 `auth_unavailable`，登出仍删除本地会话并返回 204。超时上限由配置 `BFF_UPSTREAM_TIMEOUT_MS` 提供（默认 10 秒），`.env.example` 与 `turbo.json` 同步。
- **BFF 错误响应健壮性**：`invalidInput` 对 `null`/`undefined` 路径段与对象 `key` 做空值保护（对齐 backend）；`HttpExceptionFilter` 在 headers 已发送时仍记录 5xx（`response_already_sent`），与 backend 对齐；全局 `SessionGuard` 改为 `useExisting` 注册以便测试覆盖。
- **BFF 时钟注入**：`SessionService` 与 `AuthService` 使用与 `SessionStore` 相同的可注入时钟，消除 `Date.now()` 硬编码与测试对真实时间的依赖。
- **BFF 测试重构与补齐**：拆分 `auth.http.spec.ts` 为按路由/关注点的用例，改以覆盖 Supabase 边界（`SUPABASE_CLIENT_FACTORY`）替代覆盖 `AuthService`；错误映射测试断言公开 `code`/`message`/`fields`，覆盖 `AuthWeakPasswordError`、`email_address_invalid`、`email_address_not_authorized`、超时、`toSignupSendException`、`isOtpRejection`；补 headers-sent 分支、`invalidInput` 空值路径、`REFRESH_SKEW_MS` 边界与续期后会话被删的分支。
- **两个 Nest 应用的生产化基线**：`main.ts` 调用 `enableShutdownHooks()`；使用 JSON `ConsoleLogger`（含 `logLevels` 与 `redact`），日志改为“短消息 + 结构化参数”；backend 监听 `127.0.0.1`；backend 覆盖率排除测试辅助文件 `src/**/__tests__/**`；BFF OpenAPI 导出脚本纳入测试/校验而不是被排除后无人验证。
- **文档与清单对齐**：`apps/backend/AGENTS.md`、`apps/bff/AGENTS.md`、对应 `README.md`、根 `AGENTS.md`、`packages/config` 与 `packages/request` README 中的 `@workspace/vitest-config/base` 改为实际导入路径 `@workspace/vitest-config`；`app.module.ts`、`main.ts`、`config.ts` 等新增/变更点的规则说明同步；各 workspace 包 `engines.node` 与根 `>=26.13.1` 对齐。
- **不变**：公开 HTTP 状态码、错误码、会话语义、CORS、OpenAPI 路径与 schema 不改（仅在 `weak_password`、超时、headers-sent 日志等契约已有场景上落实行为）；不引入 `@nestjs/config`、`@nestjs/throttler`、数据库或新运行时依赖。

## Capabilities

### New Capabilities

无。

### Modified Capabilities

- `bff-http-boundary`: 修改“HTTP 错误支持稳定处理”，把 `weak_password` 映射为 400、BFF 校验路径对空值安全、headers 已发送后仍记录 5xx 日志写入要求；新增“收到终止信号时优雅关闭”。
- `bff-auth-api`: 修改“认证错误状态码”与“登出端点”，补充上游调用超时的配置、503 与登出仍 204 的行为。
- `backend-http-boundary`: 新增“服务只监听本机回环地址”与“收到终止信号时优雅关闭”。
- `bff-signup-api`: 修改“邮箱注册”，明确 `weak_password` 在真实 SDK 错误类型下返回 400 与公开码。

## Impact

- `apps/bff/src/modules/auth/{controllers,services,mappers,providers,guards,__tests__}/`、`apps/bff/src/common/{exceptions,filters,middleware}/`、`apps/bff/src/config/{config.ts,headers.ts}`、`apps/bff/src/{main.ts,app.module.ts}`、`apps/bff/vitest.config.ts`、`apps/bff/package.json`。
- `apps/backend/src/{main.ts,bootstrap.ts}`、`apps/backend/src/common/{middleware,filters}/`、`apps/backend/src/config/config.ts`、`apps/backend/vitest.config.ts`、`apps/backend/package.json`。
- `.env.example`、`turbo.json`、根 `AGENTS.md`、`apps/backend/AGENTS.md`、`apps/bff/AGENTS.md`、`apps/backend/README.md`、`apps/bff/README.md`、`doc/development.md`、`packages/config/README.md`、`packages/request/README.md`、各 workspace 包 `package.json` 的 `engines.node`。
- 测试与快照：`apps/bff/openapi.json` 若 schemas 未变则不变；无新增运行时依赖（SDK 已包含错误类型与 `global.fetch` 选项）；`@nestjs/config`、`class-validator`、数据库不引入。
