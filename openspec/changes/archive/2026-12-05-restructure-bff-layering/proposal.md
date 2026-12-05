# Proposal

## Why

BFF 当前按 `config/`、`http/`、`modules/`、`types/` 分层，但 `http/` 与 `config/http.ts` 重名，模块内 controller、service、schema、infrastructure、types 的归属不统一，`AuthController` 还承担会话续期编排。接入工作台业务模块之前，需要一套与主流 NestJS / BFF 项目一致、可直接复制到新模块的分层，避免每个模块各自发明结构。

## What Changes

- 将 `src/http/` 重组为 `src/common/`，按 `decorators/`、`exceptions/`、`filters/`、`middleware/` 放置横切 HTTP 边界；`guards/`、`interceptors/`、`pipes/`、`types/`、`utils/` 作为预留位置，出现对应代码时再建，不创建空目录。
- 模块内部统一为 `controllers/`、`services/`、`dtos/`、`guards/`、`mappers/`、`providers/`、`types/`、`__tests__/`；`auth` 与 `health` 按此迁移。
- 新增 `services/session.service.ts`，把 `AuthController` 中的会话建立、续期合并与退出编排移出；controller 只保留 HTTP 映射。
- DTO 改为 `dtos/*.schema.ts`，类型显式定义在模块 `types/` 或 `@workspace/types`，schema 用 `satisfies z.ZodType<T>` 锁定，移除 `z.infer`。`@workspace/types` 只保留跨应用公开响应（`AuthUser`、`AuthSession`、`HealthResponse`），带 Supabase token 的内部类型留在 auth 模块。
- `src/types/auth.types.ts` 迁入 `modules/auth/types/auth.types.ts`，并补充 `Credentials`、`LoginBody`、`SignupEmailBody`、`VerifySignupCodeBody` 等请求 DTO 类型。
- `config/http.ts` 重命名为 `config/headers.ts`，消除与 `src/http/` 的重名。
- 不修改任何路由、状态码、错误码、响应体或 OpenAPI 输出；不新增运行时依赖。

## Capabilities

### New Capabilities

无。本次为纯重构，外部可观察行为不变。

### Modified Capabilities

无。`bff-auth-api` 与 `bff-http-boundary` 的规格不变；本变更在 `.openspec.yaml` 设置 `skip_specs: true`。

## Impact

- `apps/bff/src/**` 的目录、import、provider / exports 与测试路径。
- `apps/bff/README.md`、`apps/bff/CLAUDE.md`、`doc/architecture/bff.md` 的目录与入口说明。
- `openspec/config.yaml` 中 BFF 分层的当前状态描述。
- 不影响 `apps/frontend`、`apps/backend`、`packages/*`、HTTP 契约或 `openapi.json`。
