# apps/bff

独立 BFF：NestJS 12 + ESM，默认监听 `127.0.0.1:4000`（`BFF_PORT` 可覆盖，只绑回环）。

## 职责

- 当前负责认证、会话和公开响应。后续按页面需要聚合业务数据、反馈任务进展。
- 认证侧持有 Supabase 会话：BFF 是唯一调用 Supabase Auth 的进程，Supabase token 留在进程内，渲染进程只拿不透明会话 id，并通过 `x-session-id` 请求头带回。
- 不承载领域规则；接口契约、用例、比对等逻辑属于 `apps/backend`。
- 对外端点：
  - `GET /health` → `{"status":"ok","service":"bff"}`
  - `POST /auth/login`：JSON `{ email, password }` → `AuthSession`
  - `GET /auth/session`：`x-session-id` → `AuthSession`，临近到期自动续期
  - `POST /auth/logout`：`x-session-id` → 204（幂等，仅退出当前会话）
  - `POST /auth/register`：JSON `{ email, password }` → 204；已确认邮箱重复注册 → 409 `email_already_registered`
  - `POST /auth/register/resend`：JSON `{ email }` → 204（上游对未注册、已确认与未确认邮箱都返回成功，接口不暴露账号状态）
  - `POST /auth/register/verify`：JSON `{ email, code }` → `AuthSession`，`code` 为八位数字字符串
  - `GET /docs`：Swagger UI；`GET /docs-json`：OpenAPI 3.0 文档（schema 由同一套 Zod 生成）

## 运行

在仓库根目录执行：

```bash
pnpm dev --filter=bff    # 仓库根执行；加载 .env 后经 Turbo 只启动 BFF（4000）
pnpm --filter bff build      # nest build，输出 dist/
pnpm --filter bff start      # nest start（环境变量需由调用方注入）
pnpm --filter bff start:prod # node dist/main（环境变量需由调用方注入）
pnpm --filter bff lint       # oxlint .，根配置
pnpm --filter bff format     # oxfmt --check .，根配置
pnpm --filter bff openapi:export  # 重新生成 apps/bff/openapi.json（供 Apifox 等从 Git 导入）
```

`openapi:export` 装配 `AppModule` 生成快照。它与运行时 `/docs-json` 共用 Swagger 配置及本包 `package.json` 的版本，快照经 Oxfmt 格式化。改动端点或 schema 后重新导出并提交 `openapi.json`。发布流程升级版本时也会导出。`src/scripts/__tests__/export-openapi.spec.ts` 会在测试时重写快照并与仓库文件对比。

运行 `dist/` 时保留包根的 `package.json`。BFF 在启动时从这里读取 Swagger 版本。

端口由 `src/config/config.ts` 的 `loadConfig()` 解析 `BFF_PORT`，未设置时用 4000；上游请求超时由 `BFF_UPSTREAM_TIMEOUT_MS` 配置，默认 10000 毫秒。启动时经 `BFF_CONFIG` 注入后**只监听 `127.0.0.1`**，局域网不可达。根 `pnpm dev` 会通过 Turbo 传入这些变量。

日志在终端保持 Nest 彩色文本，stdout 或 stderr 重定向到管道 / 日志采集时输出 JSON 行（`ConsoleLogger({ json: !process.stdout.isTTY || !process.stderr.isTTY, redact: [...] })`），收到 `SIGTERM` / `SIGINT` 时通过关闭钩子排空在途请求后退出。上游错误（含 SDK 的 `AuthWeakPasswordError`）统一在服务层映射为公开错误；Supabase 请求受超时约束，超时按 503 处理，登出仍返回 204。

CORS 只放行 `http://localhost:3000`（开发态渲染进程）与 `app://bundle`（打包态渲染进程），配置在 `src/config/cors.ts`；认证请求走自定义头，不使用 cookie 与凭据模式。

BFF 路由默认要求有效会话。健康检查、登录、注册发码、重发、验证和幂等退出是公开路由。响应头 `X-Request-Id` 可用于关联访问日志，日志记录方法、状态和耗时。

成功 JSON 按端点 schema 返回，注册发码、重发与退出返回空体 204。失败响应包含 `statusCode`、`code`、`message` 和 `requestId`，字段校验错误另带 `fields`，可供双语表单定位错误字段。注册重复使用 409 公开码，前端按 `code` 分流；具体契约见 [OpenAPI](openapi.json)。

### 认证联调

- `/health` 连不上时，先检查终端的环境校验错误。BFF 启动需要 Supabase URL、publishable key 与内部 token，变量名见 [根环境示例](../../.env.example)。
- 浏览器从 `http://localhost:3000` 发起请求。用其他主机名或端口访问前端时，先核对 BFF 的来源白名单。
- 注册发码返回 `204` 表示接口已受理。已确认邮箱重复注册返回 `409 email_already_registered`：邮箱确认开启时 Supabase 不报错，而是返回 `identities` 为空的混淆用户，BFF 据此判定为重复。重发对未注册、已确认与未确认邮箱都返回 `204`，这是上游行为，接口不暴露账号状态。排查实际收件时，检查 Supabase Auth 的确认注册邮件模板、八位验证码设置、SMTP 和发送日志。已经收到验证码的用户可直接提交邮箱和验证码。
- `GET /auth/session` 返回 `401` 时，当前会话 ID 已不可用。重新登录后用新 ID 调试。

## 目录

```text
apps/bff/
+-- src/
|   +-- main.ts                  # 创建 Nest 应用（TTY 彩色 / 管道 JSON 日志、关闭钩子）、读取 BFF_CONFIG 和监听
|   +-- bootstrap.ts             # 生产与 HTTP 测试共用 CORS、校验和 Swagger 装配
|   +-- app.module.ts            # 挂载功能模块、全局守卫（useExisting SessionGuard）、异常过滤器和响应序列化
|   +-- common/                  # 横切 HTTP 边界（不依赖 modules）
|   |   +-- decorators/          # @PublicRoute、@ApiJsonResponse
|   |   +-- exceptions/          # PublicHttpError 与公开错误契约
|   |   +-- filters/             # 全局异常过滤器
|   |   +-- middleware/          # 请求 ID 与访问日志
|   |   +-- utils/               # fetchWithTimeout 上游超时包装
|   +-- config/                  # 启动配置与常量
|   |   +-- config.ts            # schema、loadConfig、BFF_CONFIG token
|   |   +-- config.module.ts     # @Global()，提供 BFF_CONFIG
|   |   +-- cors.ts              # 允许的 Origin 与 CORS 选项
|   |   +-- headers.ts           # x-session-id / x-request-id 常量
|   |   +-- openapi.ts           # Swagger 文档配置与 session-id security scheme
|   |   +-- __tests__/           # config 单测与共用测试配置（test-config.ts）
|   +-- scripts/
|   |   +-- export-openapi.ts    # 生成 openapi.json（openapi:export），核心可被单测导入
|   |   +-- __tests__/           # 快照与仓库 openapi.json 对比
|   +-- modules/                 # 功能模块：一个功能一个目录
|       +-- health/
|       |   +-- controllers/health.controller.ts  # GET /health
|       |   +-- dtos/health.schema.ts             # 健康响应 schema
|       |   +-- health.module.ts
|       |   +-- __tests__/
|       +-- auth/
|           +-- auth.module.ts        # 装配控制器、服务与 provider
|           +-- controllers/auth.controller.ts  # /auth/* HTTP 契约
|           +-- services/
|           |   +-- auth.service.ts    # Supabase 上游操作与错误映射
|           |   +-- session.service.ts # 会话建立、续期与退出编排（注入 SESSION_CLOCK）
|           +-- dtos/
|           |   +-- credentials.schema.ts   # 邮箱 + 密码基座
|           |   +-- login.schema.ts         # 登录请求体
|           |   +-- registration.schema.ts  # 发码 / 验证码请求体
|           |   +-- auth-session.schema.ts  # AuthSession 响应 schema
|           +-- guards/session.guard.ts     # x-session-id 校验与 @Session()
|           +-- mappers/auth-error.mapper.ts # Supabase 错误 → 公开错误
|           +-- providers/
|           |   +-- session-clock.ts          # SESSION_CLOCK token 与时钟类型
|           |   +-- session.store.ts          # 进程内会话表
|           |   +-- supabase-client.factory.ts # 无状态 Supabase 客户端工厂（带超时 fetch）
|           +-- types/auth.types.ts    # AuthTokens、StoredSession、RequestSession 与请求 DTO 类型
|           +-- __tests__/             # 模块单测（spec 与源码分离）
+-- nest-cli.json        # sourceRoot: src，deleteOutDir
+-- tsconfig.json        # nodenext + types: ["node"]
+-- openapi.json         # 生成的 OpenAPI 3.0 文档（Apifox 从 Git 导入用）
```

`common/` 下的 `guards/`、`interceptors/`、`pipes/`、`types/`、`utils/` 与顶层 `clients/` 是预留位置，出现对应代码时再建，不创建空目录。

`openapi.json` 是生成物但提交进仓库：它是 Apifox 等工具的导入源，需要与代码一起版本化。

## 依赖与边界

- 依赖走 `pnpm-workspace.yaml` 的 `backend` catalog；`typescript`、`@types/node` 走 `tooling`。
- 入参校验用 `zod` 与 NestJS 12 内置的 `StandardSchemaValidationPipe`，不装 `class-validator` / `class-transformer`。
- API 文档用 `@nestjs/swagger@12`：它原生支持 Standard Schema，`@Body({ schema })` 与 `@ApiOkResponse({ standardSchema })` 会自动生成请求 / 响应 schema，不需要额外 DTO 类；成功响应由 `src/common/decorators/api-json-response.decorator.ts` 的 `@ApiJsonResponse(description, schema)` 同时声明序列化与文档。UI 资源由包内 `swagger-ui-dist` 提供，不装 `swagger-ui-express`。
- `@supabase/supabase-js` 只用于 Supabase Auth；不装 `@supabase/ssr`、不装 ORM、不连 Postgres。
- 业务表和未来的数据库接入归 `apps/backend`。当前两个进程都没有业务数据库接入。
- 当前认证链路直接调用 Supabase Auth，尚未调用 backend。后续应用间通过网络契约集成，BFF 不导入 backend 源码。
- `POST /auth/register`、`POST /auth/register/resend` 与 `POST /auth/register/verify` 负责注册发码、重发和验证。验证接口在成功时建立 BFF 会话，响应形状与登录一致。

## 相关文档

- 包级 AI 规则：[AGENTS.md](AGENTS.md)
- 跨工具入口：[根 AGENTS.md](../../AGENTS.md)
- 项目总览：[../../README.md](../../README.md)
- 本地服务：[../backend/README.md](../backend/README.md)
- 服务边界：[BFF 与后端的分工](../../doc/architecture/bff.md)
