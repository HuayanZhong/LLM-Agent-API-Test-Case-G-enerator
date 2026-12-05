# Tasks

## 1. 横切 HTTP 边界迁入 common/

- [x] 1.1 用 `git mv` 将 `src/http/` 下的文件迁到 `src/common/{decorators,exceptions,filters,middleware}/`，按角色重命名为 `public-route.decorator.ts`、`api-json-response.decorator.ts`、`public-http-error.exception.ts`、`http-exception.filter.ts`、`request-context.middleware.ts`；验证 `git status` 显示重命名，`src/http/` 不再有文件。
- [x] 1.2 更新 `bootstrap.ts`、`app.module.ts`、auth 模块、`config/` 与测试中的 import，保持 ESM `.ts` 后缀；验证 `pnpm --filter bff check-types` 退出 0。
- [x] 1.3 运行 `pnpm --filter bff test`，确认请求 ID、CORS、异常过滤和 OpenAPI 相关用例通过；本次不修改任何断言。

## 2. auth 模块按角色分层

- [x] 2.1 将 `modules/auth/auth.controller.ts` 移到 `controllers/`，`auth.service.ts` 移到 `services/`，`auth-error.mapper.ts` 移到 `mappers/`，`supabase-client.ts` 与 `session-store.ts` 移到 `providers/` 并重命名 `supabase-client.factory.ts`；同步 `__tests__/` 的 import，验证 `pnpm --filter bff check-types` 通过。
- [x] 2.2 新增 `services/session.service.ts`，原样迁移 controller 中的 `createSession`、`refreshOnce`、`refresh` 与会话退出编排；controller 改为调用 `AuthService` / `SessionService`，不改变状态码、错误码和响应体；新增 `__tests__/session.service.spec.ts`，覆盖建立、并发续期合并、续期失败删除和退出幂等。
- [x] 2.3 调整 `auth.module.ts` 的 providers / exports：`SessionStore` 仍导出，`AuthService` 不导出；验证 `auth.module.spec.ts`、`auth.controller.spec.ts`、`session.guard.spec.ts`、`session-store.spec.ts` 全部通过。

## 3. DTO、类型与错误契约

- [x] 3.1 将 `src/types/auth.types.ts` 迁到 `modules/auth/types/auth.types.ts`，补充 `Credentials`、`LoginBody`、`SignupEmailBody`、`VerifySignupCodeBody`；更新所有引用，确认源码中不再出现旧 `types/auth.types` 路径。
- [x] 3.2 将 `schemas/` 改为 `dtos/`；把 controller 内的 `signupEmailSchema` / `signupCodeSchema` 移到 `registration.schema.ts`；所有 DTO 改为显式类型 + `satisfies z.ZodType<T>`，删除 `z.infer`；验证 `pnpm --filter bff check-types` 和 `login.schema.spec.ts` 通过。
- [x] 3.3 在 `common/exceptions/public-http-error.exception.ts` 显式定义 `FieldError`、`PublicError`、`HttpErrorBody`，`httpErrorSchema` 用 `satisfies z.ZodType<HttpErrorBody>`；`authUserSchema` / `authSessionSchema` / `healthResponseSchema` 同样改为 `satisfies`；验证 `openapi.spec.ts` 与 `auth.http.spec.ts` 通过，且 `/docs-json` 与 `openapi.json` 一致。

## 4. health 模块与 config 重命名

- [x] 4.1 将 `health.controller.ts` 移到 `controllers/`，`health.schema.ts` 移到 `dtos/`；更新 import，验证 `health.controller.spec.ts` 通过。
- [x] 4.2 将 `config/http.ts` 重命名为 `config/headers.ts`，更新所有引用；验证 `cors.spec.ts` 与 `check-types` 通过，确认源码中没有旧的 `config/http` 引用。

## 5. 文档与规格上下文同步

- [x] 5.1 更新 `apps/bff/README.md` 的目录树与 `common/`、`modules/*/{controllers,services,dtos,...}` 说明；验证文档中的每个路径都存在。
- [x] 5.2 更新 `apps/bff/CLAUDE.md` 的目录入口、`config/headers.ts`、`SessionService` 与 `satisfies z.ZodType<T>` 约定；验证链接和路径可达。
- [x] 5.3 更新 `doc/architecture/bff.md` 的模块草图、请求流程与 `openspec/config.yaml` 的分层描述；验证 `pnpm exec openspec validate --all --strict` 通过。
- [x] 5.4 在 `openspec/README.md` 的活跃变更表加入 `restructure-bff-layering`；验证链接可达。

## 6. 集成验证

- [x] 6.1 运行 `pnpm --filter bff check-types`、`pnpm --filter bff test`、`pnpm --filter bff lint`、`pnpm --filter bff format`，确认全部退出码为 0 且行覆盖率不低于 95%。
- [x] 6.2 运行 `pnpm --filter bff build`；运行 `pnpm --filter bff openapi:export` 后执行 `git diff --exit-code apps/bff/openapi.json`，确认 HTTP 契约未变化。
- [x] 6.3 运行 `pnpm knip` 与 `pnpm sherif`，确认重构没有引入死文件、死导出或依赖不一致。
- [x] 6.4 运行 `pnpm exec openspec validate --all --strict`，确认本变更与既有规格全部通过。

## Workflow follow-up

- 评审与验证完成后归档本变更。
