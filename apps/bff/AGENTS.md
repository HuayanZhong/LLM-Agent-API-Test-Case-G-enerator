# AGENTS.md

`apps/bff` 的包级规则，Claude Code 与 Codex 共用这一份正文；同目录 `CLAUDE.md` 只有一行 `@AGENTS.md`。项目级规则见 [../../AGENTS.md](../../AGENTS.md)。

## 本包职责

独立 BFF 目前提供认证、会话和健康检查。Supabase token 存在 BFF 进程内，渲染进程持有不透明会话 ID。进度反馈与接口聚合属于后续规划，领域逻辑放在 `apps/backend`。见 [BFF 与后端的分工](../../doc/architecture/bff.md)。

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

- 启动：`src/main.ts` 创建容器并监听，`src/bootstrap.ts` 装配请求上下文、全局校验、CORS 和 Swagger。HTTP 测试必须调用同一装配入口。`src/app.module.ts` 注册全局守卫、异常过滤器和响应序列化。契约与路由见 [README.md](README.md)。
- 环境变量：`src/config/config.ts` 定义 `bffEnvSchema`、`loadConfig()` 与 `BFF_CONFIG` token，测试在 `src/config/__tests__/config.spec.ts`；`src/config/config.module.ts` 以 `@Global()` 提供配置，端口、上游超时 `BFF_UPSTREAM_TIMEOUT_MS`（默认 10000ms）等都经 `BFF_CONFIG` 取得。
- CORS：`src/config/cors.ts` 只放行 `http://localhost:3000` 与 `app://bundle`，认证请求头是 `content-type` 与 `x-session-id`；不启用凭据模式。
- Swagger：`src/config/openapi.ts` 提供运行时与快照共用的文档生成函数。请求体通过 `@Body({ schema })` 声明，避免额外的 `@ApiBody` 覆盖反射结果。成功 JSON 用 `src/common/decorators/api-json-response.decorator.ts` 的 `@ApiJsonResponse(description, schema)` 同时声明运行时序列化与 OpenAPI 契约。公开错误契约在 `src/common/exceptions/public-http-error.exception.ts`。`openapi.spec.ts` 断言路径、请求体、响应与 security scheme。
- `GET /health` 的返回形状来自 `@workspace/types` 的 `HealthResponse`，只做 `import type` 标注；入参校验 schema 与装饰器留在本包。
- 测试：`src/**/*.spec.ts`，放在所属模块的 `__tests__/`。认证 HTTP 测试按路由/关注点拆成独立用例，每个用例覆盖 `SUPABASE_CLIENT_FACTORY` 注入假 Supabase auth 客户端以走真实 `AuthService` / mapper / `SessionService`；登录、注册等失败断言公开 `code` / `fields` / `requestId`。
- 功能模块统一放 `src/modules/<module>/`，内部按 `controllers/`、`services/`、`dtos/`、`guards/`、`mappers/`、`providers/`、`types/`、`__tests__/` 分（`modules/health/`、`modules/auth/` 即此形态），并在 `AppModule` 的 `imports` 注册；`AppModule` 只做装配，不直接挂 controller。
- 前端可见的公开形状（`AuthUser`、`AuthSession`、`FieldError`、`HttpErrorBody`）放 `@workspace/types`；带 Supabase token 的 `AuthTokens` / `StoredSession` / `RequestSession` 留在 `modules/auth/types/auth.types.ts`，不进共享包。BFF 内部跨模块类型预留 `src/common/types/`；模块内部类型放自己的 `types/`。
- 认证：`services/auth.service.ts` 只调用 Supabase，并在服务层通过 `mappers/auth-error.mapper.ts` 把上游错误映射为 `PublicHttpError`（包括 SDK 的弱密码错误类型）；`services/session.service.ts` 负责会话建立、续期与退出编排，`providers/session.store.ts` 持有内存会话。会话守卫在 `AppModule` 作为 provider 暴露并用 `APP_GUARD` `useExisting` 指向它（测试可 `overrideProvider(SessionGuard)`）。公开路由通过 `@PublicRoute()` 声明，受保护路由可以用 `@Session()` 读取会话。内部异常交给全局过滤器；`SESSION_CLOCK` token 提供 `SessionStore`、`SessionService` 与 `AuthService` 共用的可注入时钟。

## 本包约束

- ESM：`"type": "module"`。BFF 源码的相对 import 统一写 `.ts` 后缀（`./app.module.ts`）。`tsconfig.json` 开启 `allowImportingTsExtensions` 与 `rewriteRelativeImportExtensions`，编译产物使用 `.js`。Nest 官方 ESM 模板在源码中使用 `.js` 后缀，TypeScript 的 NodeNext 解析可以将其关联到 `.ts` 源文件。
- `tsconfig.json` 使用 `module: nodenext`、`types: ["node"]`；不要把 `vitest/globals` 加回来，`nest build` 会因缺类型失败。
- 测试配置继承 `@workspace/vitest-config` 的 base 导出；`include` 只认 `src/**/*.spec.ts`。
- 覆盖率只卡行覆盖率 95%（`coverage.thresholds.lines`）；`src/main.ts` 与 `src/**/__tests__/**`（测试与测试辅助）已在 `coverage.exclude` 中排除。
- `nest build` 会先删 `dist/`（`deleteOutDir`）；`tsconfig.build.json` 的 `**/*spec.ts` 保证测试不进 dist。
- BFF 只做聚合与会话：不要把用例生成、比对、知识沉淀写进本包。
- 业务表访问属于 backend 的后续实现。BFF 在进程内 `Map` 保存会话，进程重启会清除会话。
- Supabase 依赖只有 `@supabase/supabase-js`（Auth 用）；不装 `@supabase/ssr`，认证不走 cookie。
- `@workspace/config` 是运行时依赖，放在 `dependencies`；环境变量统一经 `ConfigModule` 提供的 `BFF_CONFIG` 读取，`loadConfig()` 只在 `config.module.ts` 调用一次，不要在 `main.ts` 或业务代码里直接读 `process.env`。非法配置会在启动阶段抛 `EnvError` 并中止，这是预期行为。
- 跨应用共享类型只从 `@workspace/types` 用 `import type` 引用；controller 入参的 Zod schema、`StandardSchemaValidationPipe` 绑定与装饰器类一律留在本包，不进共享包。
- DTO 类型显式定义在模块 `types/` 或 `@workspace/types`，schema 用 `satisfies z.ZodType<T>` 锁定；不要用 `z.infer` 反推类型。
- 应用之间通过网络契约集成，应用源码不跨包 import。当前认证链路不调用 backend。
- 认证入参校验走 `@Body({ schema })` + 全局 `StandardSchemaValidationPipe`；两者缺一不可，只有 schema 不会触发校验，只有全局 pipe 没有 schema 也不会校验。不要引入 `class-validator` / `class-transformer`。
- 会话凭证是 `x-session-id` 请求头里的不透明 id，常量在 `src/config/headers.ts`。`GET /auth/session` 在剩余 60 秒内到期时用 refresh token 续期，续期逻辑在 `services/session.service.ts`。同一会话只发出一次并发续期请求，写回须匹配用户身份且会话仍存在，失败则返回 401。`POST /auth/logout` 幂等，先删除本地会话，再以上游 `scope=local` 吊销当前会话。
- 上游调用都有超时：`common/utils/fetch-with-timeout.ts` 用 `AbortSignal.timeout(BFF_UPSTREAM_TIMEOUT_MS)` 包装 `global.fetch`，登出原始 `fetch` 复用同一包装；超时按 503 `auth_unavailable` 处理，登出仍删除本地会话并返回 204。`main.ts` 用 `ConsoleLogger`（`json: !process.stdout.isTTY || !process.stderr.isTTY`：终端彩色文本，管道 / 日志采集输出 JSON；带 `logLevels`、`redact`）并在 `listen` 前调用 `enableShutdownHooks()`；访问日志与错误日志采用“短消息 + 结构化参数”，不把对象直接当 message 传入。
- 注册接口位于 `/auth/register`、`/auth/register/resend` 和 `/auth/register/verify`。新邮箱发码与重发返回 204，验证成功返回 200 和新建的 BFF 会话；已确认邮箱重复注册返回 409 `email_already_registered`。邮箱确认开启时 Supabase 不报错，而是返回 `identities` 为空的混淆用户，`AuthService.register` 据此判定重复；关闭邮箱确认时上游返回的 `user_already_exists` 也映射为同一公开码。重发对未注册、已确认与未确认邮箱都返回 204，不暴露账号状态。Supabase 的 Confirm sign up 模板输出 `{{ .Token }}`。
- `openapi.json` 是生成物且提交进仓库：它由 `src/scripts/export-openapi.ts` 生成，是 Apifox 等工具的 Git 导入源。改动 controller、`dtos/*.schema.ts` 或响应注解后，必须执行 `pnpm --filter bff openapi:export` 并提交新文件；脚本只装配容器，不监听端口、不访问 Supabase，缺 env 时用占位值。`src/scripts/__tests__/export-openapi.spec.ts` 通过临时目录重写快照并与仓库 `openapi.json` 对比，快照漂移会直接让 `pnpm --filter bff test` 失败。
- Lint / format 用根 `.oxlintrc.json` / `.oxfmtrc.json`，本包只提供 `lint` / `format` 脚本；Nest 源文件已统一为双引号、无分号。
- 包内技能：`.claude/skills/` 是 Nest 官方 `@nestjs/skills`（`nestjs`、`nestjs-feature`、`nestjs-testing`、`nestjs-production`，未装 `nestjs-data`），只在 `apps/bff` 子树会话按需加载。通用配方与包级规则冲突时以本文件为准：相对 import 写 `.ts` 后缀（技能里是 `.js`）、校验只用 `@Body({ schema })` 且不许引入 `class-validator`、配置只用 `BFF_CONFIG` 而非 `@nestjs/config`、认证已由 Supabase Auth 承担而非 `@nestjs/authentication`。

## 改动前读什么

- 端口与全局命令：[../../README.md](../../README.md)
- 后端边界：[../backend/AGENTS.md](../backend/AGENTS.md)
- 文档同步：[../../.claude/rules/doc-sync.md](../../.claude/rules/doc-sync.md)
- 注释规则：[../../.claude/rules/code-comments.md](../../.claude/rules/code-comments.md)
- Nest 官方技能：`.claude/skills/`（见「本包约束」最后一条）

## 验证

- `pnpm --filter bff build` 退出码 0。
- `pnpm --filter bff test` 用例通过，行覆盖率 ≥ 95%。
- `pnpm dev --filter=bff` 后 `curl http://localhost:4000/health` 返回 `{"status":"ok","service":"bff"}`；不带 `x-session-id` 请求 `/auth/session` 返回 401，`OPTIONS /auth/login` 带 `Origin: http://localhost:3000` 返回匹配的 CORS 头；`curl http://localhost:4000/docs-json` 返回包含健康检查和六个认证路径的 OpenAPI JSON。

## 入口与索引

- 本包说明：[README.md](README.md)
- 本地服务：[../backend/AGENTS.md](../backend/AGENTS.md)
- HTTP 契约：[openapi.json](openapi.json)
- 项目工作流：[OpenSpec 索引](../../openspec/README.md)
