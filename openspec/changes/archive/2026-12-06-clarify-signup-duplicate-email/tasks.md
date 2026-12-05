# Tasks

## 1. BFF 重复注册识别

- [x] 1.1 在 `auth-error.mapper.ts` 增加 `duplicateSignup()`，`toSignupSendException` 对 `PublicHttpError` 原样返回并把 `user_already_exists` / `email_exists` 映射为 409 `email_already_registered`；删除 resend 的 `email_already_confirmed` / `user_not_found` 映射；运行 mapper 单测通过
- [x] 1.2 在 `AuthService.register` 检查 `signUp` 返回的 `user.identities`：空数组识别为已确认账号的重复注册并抛 `duplicateSignup()`，字段缺失时保持成功；运行 `auth.service.spec.ts` 通过
- [x] 1.3 在 `AuthController` 保留 `register` 的 409 响应注解，移除 resend 的 409 / 404 注解；运行 controller 单测通过
- [x] 1.4 更新 HTTP 集成测试与 `openapi.spec.ts`：覆盖重复注册 409、resend 仍 204、响应不含上游原文；运行 `pnpm --filter bff test` 通过且行覆盖率 ≥ 95%

## 2. 前端注册页

- [x] 2.1 在 `zh-CN.json` / `en-US.json` 新增 `emailAlreadyRegistered`、`emailAlreadyRegisteredDescription`、`goToLogin`；运行 `pnpm --filter @workspace/i18n test` 通过
- [x] 2.2 在 `register-form.tsx` 增加重复邮箱状态：409 时不启动冷却、不锁定密码，渲染常驻提示与去登录动作；修改邮箱时清空状态；运行 `pnpm --filter frontend check-types` 通过
- [x] 2.3 补 `register.test.tsx`：覆盖 409 提示、去登录、修改邮箱清空提示；运行 `pnpm --filter frontend test` 通过且行覆盖率 ≥ 95%
- [x] 2.4 去登录动作在跳转前写入 `interface-test-agent:last-email`，并在测试中断言 localStorage 写入值

## 3. 契约产物与文档

- [x] 3.1 执行 `pnpm --filter bff openapi:export` 并提交 `openapi.json`；核对 `register` 的 409 存在、`resend` 不含 409 / 404
- [x] 3.2 更新 `apps/bff/README.md`、`apps/bff/CLAUDE.md` 与 `apps/frontend/README.md`：说明混淆响应识别、resend 保持 204 与邮箱确认配置的依赖
- [x] 3.3 更新 `.changeset/clarify-signup-duplicate-email.md` 的变更摘要

## 4. 集成验证

- [x] 4.1 运行 `pnpm lint`、`pnpm check-types`、`pnpm test`、`pnpm format`，全部退出码 0
- [x] 4.2 已确认测试邮箱调用 `POST /auth/register` 返回 409 `email_already_registered`；前端根据该码展示常驻提示与去登录；记录实际响应到变更说明
- [x] 4.3 运行 `pnpm exec openspec validate --all` 通过

## 验收记录

- 2026-12-06，`POST /auth/register`（已确认测试邮箱）返回：
  `409 {"statusCode":409,"code":"email_already_registered","message":"该邮箱已注册，请直接登录","requestId":"..."}`。
- 同日 `POST /auth/register/resend`（同一邮箱）返回 `204`，符合 GoTrue 对已确认账号也返回成功的实现。
- 判定依据：GoTrue `signup.go` 在 `mailer_autoconfirm: false` 时对已存在账号返回 `200` 与 `obfuscatedSignupUser`（`identities: []`）；`AuthService.register` 据此识别重复注册。

## Workflow follow-up

- 人工确认计划后执行 apply。
- 实现与验收完成后，按项目流程归档变更。
