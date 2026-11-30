# Design

## Context

见 `proposal.md` 的 Why。已核对本机安装与 npm 元数据：

- `@nestjs/swagger@12.1.3` 的 peer 是 `@nestjs/common/core ^12`，`class-validator` / `class-transformer` 标记为 **optional**；运行时依赖里已有 `swagger-ui-dist` 与 `@standard-schema/spec`，不需要再装 `swagger-ui-express`。
- 包内有 `StandardSchemaOpenApiConverter`：它调用 `schema["~standard"].jsonSchema.input({ target: "openapi-3.0" })`，失败时对函数式 schema 记 warn 并跳过。
- `ParameterMetadataAccessor` 会读取 `@Body({ schema })` 写入的 `param.schema`，把它作为 `standardSchema` 交给 explorer；`ApiResponseCommonMetadata` 也提供 `standardSchema` 字段。
- `zod@4.6.7` 的 `~standard` 含 `jsonSchema`，`z.toJSONSchema()` 输出 `email` 的 `format: "email"`、`password` 的 `minLength: 6`、`required` 与 `additionalProperties: false`。

## Goals / Non-Goals

**Goals:**

- `/docs` 与 `/docs-json` 可访问，文档覆盖四个端点、请求体、响应体、错误码与会话头。
- 文档 schema 直接来自 Zod，不引入 DTO 类、不复制字段规则。
- 文档与 `@workspace/types` 的公开形状保持同步。

**Non-Goals:**

- 不引入 `nestjs-zod`、`class-validator`、`swagger-ui-express`。
- 不做文档鉴权、不按环境开关；BFF 只监听本机，`/docs` 默认开启。
- 不改端点行为与错误映射。

## Decisions

### D1 用内置 Standard Schema 转换，不写 DTO 类

`@Body({ schema: loginBodySchema })` 已经存在。Swagger 12 的 explorer 会把它识别为 `standardSchema` 并转成 OpenAPI 3.0 请求体，因此**不要**再加 `@ApiBody`：一旦显式 `@ApiBody` 与反射体同时存在，explorer 默认会丢掉反射体（只有反射体带 `standardSchema` 时才保留，见 `removeBodyMetadataIfExplicitExists`）。保持单一来源。

替代方案：

- `nestjs-zod` 的 `createZodDto`：多一个依赖，并把 schema 包成 class；本仓库刻意没有 DTO 类。否决。
- `@ApiBody({ schema: z.toJSONSchema(...) })` 手写：可行但与 `@Body({schema})` 重复维护，容易漂移。否决。

### D2 响应 schema 用 `z.ZodType<公开类型>` 锁住

```ts
// schemas/auth-session.schema.ts
import type { AuthSession } from "@workspace/types"
import { z } from "zod"

export const authUserSchema = z.object({
  id: z.string(),
  email: z.email(),
})

export const authSessionSchema: z.ZodType<AuthSession> = z.object({
  sessionId: z.string(),
  user: authUserSchema,
})
```

`z.ZodType<AuthSession>` 让 tsc 检查 schema 输出与共享类型完全一致：`@workspace/types` 改了字段，这里编译失败，而不是文档悄悄过期。健康响应同理用 `z.ZodType<HealthResponse>`。

错误体按 Nest 默认形状：

```ts
export const errorResponseSchema = z.object({
  statusCode: z.number(),
  message: z.union([z.string(), z.array(z.string())]), // 400 校验是数组，其余是字符串
  error: z.string().optional(),
})
```

### D3 security scheme 叫 `session-id`，只标在受保护端点

```ts
new DocumentBuilder()
  .setTitle("BFF API")
  .setDescription("...")
  .setVersion("0.3.0")
  .addApiKey({ type: "apiKey", in: "header", name: SESSION_HEADER }, "session-id")
  .build()
```

- `GET /auth/session` 用 `@ApiSecurity("session-id")`。
- `POST /auth/logout` 不挂 security：缺头也返回 204，改成 `@ApiHeader({ name: SESSION_HEADER, required: false })` 描述。
- `POST /auth/login` 不需要会话头。

替代方案：给全局 `addSecurityRequirements` → 会把登录端点也标成需要会话，错误。否决。

### D4 挂载路径 `/docs`，JSON 在 `/docs-json`

```ts
const document = SwaggerModule.createDocument(app, openApiConfig)
SwaggerModule.setup(API_DOCS_PATH, app, document, { jsonDocumentUrl: "docs-json" })
```

放在 `main.ts`、`listen` 之前；`createDocument` 需要容器已建好，`NestFactory.create` 之后即可。BFF 只服务本机，不做开关；将来要按环境关闭时加 `swaggerUiEnabled` 即可。

### D5 版本号先写常量

`setVersion("0.3.0")` 与 `apps/bff/package.json` 当前版本一致。changesets 升版本时同步这一行；如果以后觉得麻烦，再改成运行时读 `package.json`。

### D6 文档测试生成真实 document

`src/config/openapi.spec.ts`：

```ts
const app = moduleRef.createNestApplication()
await app.init()
const document = SwaggerModule.createDocument(app, openApiConfig)
```

断言：

- `paths` 含 `/auth/login`、`/auth/session`、`/auth/logout`、`/health`；
- 登录 `requestBody.content["application/json"].schema` 含 `email` / `password` 且 required；
- 登录 200 响应 schema 含 `sessionId` 与 `user`；
- `components.securitySchemes["session-id"]` 存在，`/auth/session` 的 `get.security` 引用它；
- `logout` 的 `post.responses["204"]` 存在。

测试用 `overrideProvider(BFF_CONFIG)` 固定配置，不依赖 `process.env`；生成完 `await app.close()`。

## Risks / Trade-offs

- [`@nestjs/swagger` 12 的 Standard Schema 支持尚新] → 若 converter 对某个 Zod 结构转换失败，`/docs-json` 对应字段会缺失；用 D6 的断言把关键字段钉住。
- [文档端点对本机任何进程可见] → BFF 只监听本机（配合评审建议的 `127.0.0.1`）；如需隐藏再加开关。
- [版本号常量会漂移] → 在 D5 记录同步义务；changesets 升版时一起改。
- [`@ApiBody` 与反射体并存会覆盖反射 schema] → D1 明确不再加 `@ApiBody`。

## Migration Plan

1. 加依赖与 catalog 条目，`pnpm install`。
2. 写 `openapi.ts` 与三份 schema，`pnpm --filter bff check-types`。
3. 挂载到 `main.ts`，跑 `pnpm --filter bff build` 与启动后 `curl /docs-json`。
4. 补控制器注解与 `openapi.spec.ts`，`pnpm --filter bff test`。
5. 同步文档，跑 lint / format / knip / sherif / openspec validate。
6. 回滚：删除依赖与两条路由注册即可，无数据迁移。

## Open Questions

无。
