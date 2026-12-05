# Proposal

## Why

重复注册时，BFF 把 Supabase 的 `user_already_exists` / `email_exists` 当成成功返回 204，前端据此进入冷却并提示"查收验证码"。但 Supabase 对已存在账号的 `signUp` 不会再次发送注册邮件，用户实际收不到验证码，只能停在注册页等待。上游已经明确给出"账号已存在"的信号，当前实现却主动丢弃，导致界面与实际状态不一致。

## What Changes

- `POST /auth/register`：邮箱已确认时不再返回 204，改为 **BREAKING** 返回 409 与公开错误码 `email_already_registered`。邮箱确认开启时 Supabase 不报错，而是返回 `identities` 为空的混淆用户；BFF MUST 识别该响应并判定为重复注册。
- `POST /auth/register/resend`：保持 204。Supabase 对未确认、已确认与未注册邮箱都返回成功，接口无法区分，MUST NOT 因此暴露账号状态。
- 删除 `isEnumerationSafeSignupError` / `isEnumerationSafeResendError` 两个吞错判定及其测试；重复注册统一由 `AuthService` 识别并映射成稳定公开码。
- 注册页：发码收到 `email_already_registered` 时不启动冷却、不锁定密码，展示常驻提示与"去登录"动作。新增 zh-CN / en-US 文案。
- 同步 OpenAPI 快照、`apps/bff/README.md`、`apps/bff/CLAUDE.md` 与相关 OpenSpec 主规格。
- 明确取舍：注册接口对已确认账号暴露存在性（便于引导登录）；重发接口仍不暴露。该识别依赖 GoTrue 在邮箱确认开启时返回空 `identities` 的混淆用户，属于未文档化行为，需在升级 Supabase 后复验。

## Capabilities

### New Capabilities

无。

### Modified Capabilities

- `bff-signup-api`: 注册失败契约变化——已确认邮箱重复注册新增 409 公开错误码，重发保持 204。
- `register-page`: 注册页对重复邮箱的处理变化——不进入冷却、展示去登录入口。
- `bff-http-boundary`: 注册公开错误码清单扩展，前端按公开错误码分流的场景覆盖 409。

## Impact

- `apps/bff`：`modules/auth/controllers/auth.controller.ts`、`modules/auth/mappers/auth-error.mapper.ts`、对应单测与 HTTP 集成测试、`openapi.json` 快照。
- `apps/frontend`：`features/auth/components/forms/register-form.tsx`、`__tests__/register.test.tsx`、语言文案消费。
- `packages/i18n`：`zh-CN.json` 与 `en-US.json` 新增注册错误与动作文案。
- `openspec/specs/{bff-signup-api,register-page,bff-http-boundary}/spec.md`。
- 文档：`apps/bff/README.md`、`apps/bff/CLAUDE.md`。
- 不影响登录、会话续期、桌面壳与 backend；无新增运行时依赖。
