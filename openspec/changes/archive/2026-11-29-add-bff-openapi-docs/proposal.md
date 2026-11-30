# Proposal

## Why

BFF 已经有 `/health` 与 `/auth/login`、`/auth/session`、`/auth/logout` 四个端点，但契约只存在于代码与 OpenSpec 规格里：渲染进程要接线时只能翻源码，错误码、请求体形状、`x-session-id` 的位置都没有机器可读的说明。`@nestjs/swagger@12.1.3` 与 Nest 12 对齐，并且原生支持 Standard Schema：`@Body({ schema })` 挂的 Zod schema 会直接变成 OpenAPI 请求体，不需要为了文档再写一套 DTO 类。

## What Changes

- 依赖：`@nestjs/swagger@12.1.3` 进 `pnpm-workspace.yaml` 的 `backend` catalog，`apps/bff` 以 `catalog:backend` 引用；`class-validator` / `class-transformer` 是可选 peer，不安装。
- 新增 `src/config/openapi.ts`：`DocumentBuilder` 配置（标题、描述、版本）与 `x-session-id` 的 apiKey security scheme；导出 `API_DOCS_PATH = "docs"`。
- `main.ts` 在 `listen` 前生成文档并挂载：`/docs` 为 Swagger UI，`/docs-json` 为 OpenAPI 3.0 JSON。
- 新增输出契约 schema：`schemas/auth-session.schema.ts`（`AuthUser` / `AuthSession`）、`schemas/error-response.schema.ts`（Nest 默认错误体）、`schemas/health.schema.ts`；均用 `z.ZodType<@workspace/types 的对应类型>` 约束，防止与共享类型漂移。
- 控制器补全注解：`@ApiTags`、`@ApiOperation`、`@ApiOkResponse({ standardSchema })`、`@ApiNoContentResponse`、`@ApiUnauthorizedResponse` / `@ApiForbiddenResponse` / `@ApiTooManyRequestsResponse` / `@ApiServiceUnavailableResponse` / `@ApiBadGatewayResponse`，受保护端点用 `@ApiSecurity("session-id")`，登出用可选 `@ApiHeader`。
- 新增 `src/config/openapi.spec.ts`：编译 `AppModule` 后生成文档，断言四条路径、登录请求体字段、会话响应字段、security scheme 与 204。
- 文档：`apps/bff/README.md` / `CLAUDE.md` 补 `/docs` 与注解规则；根 `README.md` 的 BFF 入口与 `openspec/config.yaml` 的当前状态补一行。
- **不新增**业务端点、不改认证行为、不改 CORS、不改环境变量。

## Capabilities

### New Capabilities

无。Swagger 是开发期文档工具，不改变产品的对外行为；`.openspec.yaml` 声明 `skip_specs: true`。

### Modified Capabilities

无。`bff-auth-api` 的端点契约不变，本次只是把它生成成 OpenAPI 文档。

## Impact

- 代码：`apps/bff/src/config/openapi.ts`、`apps/bff/src/main.ts`、`apps/bff/src/modules/auth/auth.controller.ts`、`apps/bff/src/modules/health/health.controller.ts`、`apps/bff/src/modules/auth/schemas/*`
- 依赖：`pnpm-workspace.yaml`（`backend` catalog）、`apps/bff/package.json`
- 文档：`apps/bff/README.md`、`apps/bff/CLAUDE.md`、根 `README.md`、`openspec/config.yaml`
- 不涉及：frontend、desktop、backend、数据库、Supabase、`turbo.json`、环境变量
