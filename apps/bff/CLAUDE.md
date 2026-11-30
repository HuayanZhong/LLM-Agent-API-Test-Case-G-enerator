# CLAUDE.md

本文件是 `apps/bff` 的包级规则。项目级规则见 [../../CLAUDE.md](../../CLAUDE.md)。

## 本包职责

独立 BFF：会话、SSE 进度、接口聚合。领域逻辑在 `apps/backend`，本包不复制。认证侧由 BFF 持有 Supabase 会话：token 只存进程内，渲染进程只拿不透明会话 id。

## 命令与端口

```bash
pnpm dev --filter=bff  # 仓库根执行；加载 .env 后经 Turbo 只启动 BFF（4000）
pnpm --filter bff build
pnpm --filter bff test    # vitest run --coverage，行覆盖率 ≥ 95%
pnpm --filter bff test:watch
pnpm --filter bff lint    # oxlint .，根配置
pnpm --filter bff format  # oxfmt --check .，根配置
pnpm --filter bff openapi:export  # 重新生成 openapi.json（Apifox 从 Git 导入用）
pnpm --filter bff start:prod
```

环境变量只在根 `package.json` 的脚本里加载；`pnpm --filter bff dev` 会绕过这一步并因缺少 `SUPABASE_URL` 等变量启动失败。直接跑 `start` / `start:prod` 时也要由调用方注入环境变量。

端口由 `src/config/config.ts` 的 `bffEnvSchema` 解析 `BFF_PORT`，默认 4000；`main.ts` 调 `app.listen(port, "127.0.0.1")`，只绑回环，`/docs` 与认证端点不对局域网开放。根 `.env` / `.env.development` 里的 `BFF_PORT` 必须在 `turbo.json` 的 `dev.env` 声明后才会传入。

## 目录与入口

- 启动：`src/main.ts`（注册全局 `StandardSchemaValidationPipe`、`enableCors`、Swagger 文档 `GET /docs` 与 `GET /docs-json`）；根模块：`src/app.module.ts`；现有路由：`src/modules/health/health.controller.ts`（`GET /health`）与 `src/modules/auth/auth.controller.ts`（`POST /auth/login`、`GET /auth/session`、`POST /auth/logout`）；`src/scripts/export-openapi.ts` 生成仓库根目录的 `openapi.json`。
- 环境变量：`src/config/config.ts` 定义 `bffEnvSchema`、`loadConfig()` 与 `BFF_CONFIG` token，测试在 `src/config/__tests__/config.spec.ts`；`src/config/config.module.ts` 以 `@Global()` 提供配置，端口经 `BFF_CONFIG` 取得。
- CORS：`src/config/cors.ts` 只放行 `http://localhost:3000` 与 `app://bundle`，认证请求头是 `content-type` 与 `x-session-id`；不启用凭据模式。
- Swagger：`src/config/openapi.ts` 定义文档配置与 `session-id` security scheme；`main.ts` 挂 `/docs`（UI）与 `/docs-json`（OpenAPI 3.0）。请求体 schema 来自 `@Body({ schema })`，响应 schema 来自 `@ApiOkResponse({ standardSchema })`；**不要**再加 `@ApiBody`，它会覆盖反射出的标准 schema。`auth-session.schema.ts` / `health.schema.ts` 用 `z.ZodType<共享类型>` 锁住输出，共享类型改字段时编译失败。`openapi.spec.ts` 断言路径、请求体、响应与 security scheme。
- `GET /health` 的返回形状来自 `@workspace/types` 的 `HealthResponse`，只做 `import type` 标注；入参校验 schema 与装饰器留在本包。
- 单元测试：`src/**/*.spec.ts`；`config/`、`modules/auth/`、`modules/health/` 的 spec 全部集中在各自的 `__tests__/`，不与源码同目录。e2e 后续放 `test/**/*.e2e-spec.ts`。
- 功能模块统一放 `src/modules/<module>/`（`modules/health/`、`modules/auth/` 即此形态），并在 `AppModule` 的 `imports` 注册；`AppModule` 只做装配，不直接挂 controller。
- 前端可见的公开形状（`AuthUser`、`AuthSession`）放 `@workspace/types`；带 Supabase token 的 `AuthTokens` / `StoredSession` / `RequestSession` 留在 `src/types/auth.types.ts`，不进共享包。模块目录内不散落 `interface`。
- 认证：`src/modules/auth/infrastructure/supabase-client.ts` 提供无状态客户端，`infrastructure/session-store.ts` 存内存会话并支持 `update` 续期，`auth.service.ts` 提供登录 / 刷新 / 登出领域方法，`auth.controller.ts` 暴露三个端点；`schemas/credentials.schema.ts` 是邮箱 + 密码基座，`schemas/login.schema.ts` 直接复用（注册 / 验证码按 `pick` / `extend` 派生，不复制字段规则）；`auth-error.mapper.ts` 把 Supabase 错误翻成 HTTP 状态码，`guards/session.guard.ts` 校验 `x-session-id` 并提供 `@Session()`。

## 本包约束

- ESM：`"type": "module"`，相对 import 写 `.ts` 后缀（`./app.module.ts`），不要写 `.js` 或省略扩展名。`tsconfig.json` 开了 `allowImportingTsExtensions` 与 `rewriteRelativeImportExtensions`，`nest build` 输出时统一改写成 `.js`；源码写 `.js` 反而会让 tsc 找不到源文件。
- `tsconfig.json` 使用 `module: nodenext`、`types: ["node"]`；不要把 `vitest/globals` 加回来，`nest build` 会因缺类型失败。
- 测试配置继承 `@workspace/vitest-config/base`；`include` 只认 `src/**/*.spec.ts`。
- 覆盖率只卡行覆盖率 95%（`coverage.thresholds.lines`）；`src/main.ts` 已在 `coverage.exclude` 中排除。
- `nest build` 会先删 `dist/`（`deleteOutDir`）；`tsconfig.build.json` 的 `**/*spec.ts` 保证测试不进 dist。
- BFF 只做聚合与会话：不要把用例生成、比对、知识沉淀写进本包。
- **不连数据库、不带 ORM**：全仓库只有 `apps/backend` 连 Postgres；BFF 不装 MikroORM / pg，不读写业务表。会话存进程内 `Map`，重启即失效，这是当前约定。
- Supabase 依赖只有 `@supabase/supabase-js`（Auth 用）；不装 `@supabase/ssr`，认证不走 cookie。
- `@workspace/config` 是运行时依赖，放在 `dependencies`；环境变量统一经 `ConfigModule` 提供的 `BFF_CONFIG` 读取，`loadConfig()` 只在 `config.module.ts` 调用一次，不要在 `main.ts` 或业务代码里直接读 `process.env`。非法配置会在启动阶段抛 `EnvError` 并中止，这是预期行为。
- 跨应用共享类型只从 `@workspace/types` 用 `import type` 引用；controller 入参的 Zod schema、`StandardSchemaValidationPipe` 绑定与装饰器类一律留在本包，不进共享包。
- 调 backend 用 HTTP，不直接 import `apps/backend` 的源码。
- 认证入参校验走 `@Body({ schema })` + 全局 `StandardSchemaValidationPipe`；两者缺一不可，只有 schema 不会触发校验，只有全局 pipe 没有 schema 也不会校验。不要引入 `class-validator` / `class-transformer`。
- 会话凭证是 `x-session-id` 请求头里的不透明 id，不是 JWT、不是 Supabase token；常量在 `src/config/http.ts`，由 guard、controller、CORS 与 OpenAPI 共用。`GET /auth/session` 在剩余 60 秒内到期时用 refresh token 续期，失败即删会话返回 401。`POST /auth/logout` 不挂 guard，未知 id 与缺头也返回 204。
- 当前没有 SSE；注册 / 验证码端点与前端接线留给后续变更。新增端点时先走 OpenSpec 提案。
- `openapi.json` 是生成物且提交进仓库：它由 `src/scripts/export-openapi.ts` 生成，是 Apifox 等工具的 Git 导入源。改动 controller、`schemas/*.schema.ts` 或响应注解后，必须执行 `pnpm --filter bff openapi:export` 并提交新文件；脚本只装配容器，不监听端口、不访问 Supabase，缺 env 时用占位值。
- Lint / format 用根 `.oxlintrc.json` / `.oxfmtrc.json`，本包只提供 `lint` / `format` 脚本；Nest 源文件已统一为双引号、无分号。

## 改动前读什么

- 端口与全局命令：[../../README.md](../../README.md)
- 后端边界：[../backend/CLAUDE.md](../backend/CLAUDE.md)
- 文档同步：[../../.claude/rules/doc-sync.md](../../.claude/rules/doc-sync.md)
- 注释规则：[../../.claude/rules/code-comments.md](../../.claude/rules/code-comments.md)

## 验证

- `pnpm --filter bff build` 退出码 0。
- `pnpm --filter bff test` 用例通过，行覆盖率 ≥ 95%。
- `pnpm dev --filter=bff` 后 `curl http://localhost:4000/health` 返回 `{"status":"ok","service":"bff"}`；不带 `x-session-id` 请求 `/auth/session` 返回 401，`OPTIONS /auth/login` 带 `Origin: http://localhost:3000` 返回匹配的 CORS 头；`curl http://localhost:4000/docs-json` 返回包含四个路径的 OpenAPI JSON。
