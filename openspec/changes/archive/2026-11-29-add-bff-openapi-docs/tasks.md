# Tasks

## 1. 依赖

- [x] 1.1 在 `pnpm-workspace.yaml` 的 `backend` catalog 增加 `"@nestjs/swagger": "^12.1.3"`，`apps/bff/package.json` 增加 `"@nestjs/swagger": "catalog:backend"`，执行 `pnpm install`；确认未安装 `class-validator` / `class-transformer` / `swagger-ui-express`

## 2. 文档配置与 schema

- [x] 2.1 新增 `src/config/openapi.ts`：`API_DOCS_PATH = "docs"`、`openApiConfig`（标题、描述、版本 `0.3.0`、`addApiKey` 名为 `session-id` 的 `x-session-id` security scheme）；`pnpm --filter bff check-types` 退出 0
- [x] 2.2 新增 `schemas/auth-session.schema.ts`（`authUserSchema`、`authSessionSchema: z.ZodType<AuthSession>`）、`schemas/error-response.schema.ts`（`errorResponseSchema`）、`schemas/health.schema.ts`（`z.ZodType<HealthResponse>`）；`pnpm --filter bff check-types` 退出 0

## 3. 挂载

- [x] 3.1 `main.ts` 在 `listen` 前调用 `SwaggerModule.createDocument(app, openApiConfig)` 与 `SwaggerModule.setup(API_DOCS_PATH, app, document, { jsonDocumentUrl: "docs-json" })`；`pnpm --filter bff build` 退出 0，启动后 `curl http://127.0.0.1:4000/docs-json` 返回包含四个路径的 OpenAPI JSON

## 4. 注解与测试

- [x] 4.1 `auth.controller.ts` 补 `@ApiTags("auth")`、每个端点的 `@ApiOperation`、`@ApiOkResponse({ standardSchema: authSessionSchema })`、`@ApiNoContentResponse`、400/401/403/429/502/503 响应、`@ApiSecurity("session-id")` 与登出的可选 `@ApiHeader`；`health.controller.ts` 补 `@ApiTags` 与 `@ApiOkResponse`；`pnpm --filter bff build` 退出 0
- [x] 4.2 新增 `src/config/openapi.spec.ts`：覆盖四条路径、登录请求体字段与 required、登录 200 响应字段、`session-id` security scheme、`/auth/session` 的 security 引用、logout 204；`pnpm --filter bff test` 通过且行覆盖率 ≥ 95%

## 5. 文档与全量检查

- [x] 5.1 更新 `apps/bff/README.md`（`/docs`、`/docs-json`、依赖说明）、`apps/bff/CLAUDE.md`（注解规则、schema 与共享类型同步、不要加 `@ApiBody`）、根 `README.md` 的 BFF 入口、`openspec/config.yaml` 的当前状态
- [x] 5.2 跑 `pnpm --filter bff test`、`build`、`lint`、`format`、`pnpm check-types`、`pnpm knip`、`pnpm sherif`、`pnpm exec openspec validate --all`，全部退出 0

## Workflow follow-up

- 验收通过后归档本变更；归档前确认 `openspec list` 无其他活跃变更。
