# Design

## Context

现状：`apps/backend` 是 NestJS 12 领域服务骨架（仅 `/health`、`/docs`、请求追踪与错误边界），`apps/bff` 提供 Supabase Auth 代理、内存会话与 OpenAPI 快照。两份应用共用 `@workspace/config` 的 `loadConfig()` / `EnvError`，BFF 用 Zod + `StandardSchemaValidationPipe` + 自定义异常体，backend 用同一套错误体但暂未引入 Zod。两个应用都只通过 `bootstrap.ts` 装配 HTTP 行为，生产入口与 HTTP 测试复用同一函数。

按 `apps/*/.claude/skills` 的 Nest 官方技能审查后确认的问题分四类：真实 Supabase 错误路径（`AuthWeakPasswordError` 未识别、上游无超时）、验证与响应错误路径（`invalidInput` 对 `null` 崩溃、headers-sent 的 5xx 不记日志）、测试接缝（映射只断言状态码、HTTP 测试覆盖 `AuthService` 而非 Supabase 边界、单一大 `it`、未注入时钟）、生产与文档基线（未启用关闭钩子、backend 监听全部网卡、非 JSON 日志、文档与 engines 偏差）。

不变约束：包级 `AGENTS.md` 优先于技能（BFF 继续用 `.ts` 相对导入后缀、`ConfigModule + BFF_CONFIG`、Zod + `@Body({ schema })`、不引入 `@nestjs/config` / `class-validator` / 数据库 / `@nestjs/authentication`）；公开状态码与错误码以 `bff-http-boundary` / `bff-auth-api` / `bff-signup-api` / `backend-http-boundary` 为准；不新增 npm 依赖。

## Goals / Non-Goals

**Goals:**

- 上游错误与超时在真实 SDK 行为下符合既有契约：`weak_password` → 400、超时 → 503、登出仍 204。
- 校验路径清洗与 headers-sent 后的 5xx 日志在两个应用行为一致。
- 错误映射与校验逻辑放到服务层，控制器只做 HTTP；全局守卫、时钟与 Supabase 边界都可在测试中替换。
- 两个 Nest 进程具备基本的生产运行时行为：优雅关闭、JSON 日志、backend 只监听回环。
- 测试断言公开契约（`code` / `fields` / `requestId`），并按关注点拆分 HTTP 测试。
- 文档、`engines.node` 与代码一致。

**Non-Goals:**

- 不引入 `@nestjs/config`、`@nestjs/throttler`、`@nestjs/terminus`、`@nestjs/observe`、`@nestjs/authentication`、`class-validator` 或数据库。
- 不改公开路由、状态码集合、错误码、OpenAPI 路径与 schema（超时上限作为可选环境变量新增，不影响既有默认行为）。
- 不做会话空闲清扫定时器、BFF 本地限流、HTTP 测试改用 `app.init()` 或把 `strictObject` 引入校验，这些已在审查中列为待定/延后项。
- 不改变前端、桌面壳与 BFF 公开响应形状；`openapi.json` 仅在 schema 注解变化时重新导出。

## Decisions

### 1. BFF 上游错误映射：识别 `AuthWeakPasswordError`，映射上移到服务层

当前 `auth-error.mapper.ts` 仅在 `isAuthApiError(error)` 分支处理 `weak_password`；而 `@supabase/auth-js` 2.120 的 `handleError` 会把 GoTrue 的 `weak_password` 转成 `AuthWeakPasswordError`（`isAuthApiError` 返回 false），导致 502。修复：

- 在 `toHttpException` 与 `toSignupSendException` 开头用 `isAuthWeakPasswordError(error)` 判断，返回 400 `weak_password`；保留 `isAuthApiError` 下的旧分支（兼容 SDK 直接抛 `AuthApiError` 的版本）。
- 控制器不再做错误翻译与布尔重复信号。`AuthService.register` 在识别到重复注册时直接抛 `duplicateSignup()`，否则在成功时返回 `void`；`AuthService` 的 `signIn`/`resendSignupCode`/`verifySignupCode`/`refresh` 在抛出前经 mapper 翻译为 `PublicHttpError`（OTP 拒绝在 `verifySignupCode` 内转 400 `invalid_code`）。
- 映射函数仍集中在 `mappers/auth-error.mapper.ts`，服务层调用它；控制器每个路由保持一次服务调用加会话建立。
- 测试改为覆盖真实错误类型：用 `new AuthWeakPasswordError(...)` 或桩 `fetch` 返回 GoTrue 载荷，不再只用 `new AuthApiError(..., "weak_password")`。

备选：只在 controller 里多包一层 `isAuthWeakPasswordError`。但控制器已违反技能第 1、2、8 条且难以用 HTTP 测试穿透，直接上移成本不大。

### 2. 上游超时：统一 `AbortSignal.timeout` fetch

- `loadConfig()` 的 `bffEnvSchema` 增加 `BFF_UPSTREAM_TIMEOUT_MS`（`envIntString().default(10000)`），`.env.example` 与 `turbo.json` 的 `dev`/`build`/`test` 转发同步；`config.ts` 的测试补默认值与自定义值覆盖。
- `createSupabaseClient` 接收 `fetchTimeoutMs`，通过 `global.fetch` 注入包装函数：调用原始 `fetch(input, { ...init, signal: AbortSignal.timeout(ms) })`；若调用方已传 `signal`，保持其生效。`auth-js` 把 `AbortError`/`TimeoutError` 转为 `AuthRetryableFetchError`，现有映射即可给出 503。
- `revokeSupabaseSession` 的原始 `fetch` 同样传 `AbortSignal.timeout(timeoutMs)`；`auth.service.spec.ts` 的 `signOut` 断言更新为带 `signal` 的 `expect.objectContaining`。
- `toHttpException` 已有 `AbortError` 分支，同时兼容 `TimeoutError`（Node 的 `AbortSignal.timeout` 抛 `DOMException` name `TimeoutError`）。

备选：用 `undici` 的 `Agent` 设全局超时。要引依赖且影响所有 `fetch`；包装函数无依赖、可单测。

### 3. 校验路径清洗与 headers-sent 日志对齐

- BFF `invalidInput` 移植 backend 的空值保护：`segment === null || segment === undefined` 归为空串；对象段取 `key` 时同样判空。两个应用的 `invalidInput` 都补单元测试：`null` 段、`{ key }` 对象段、缺 `key` 的对象段、含空格的不安全路径。
- BFF `HttpExceptionFilter` 在 `isHeadersSent` 分支先算 `statusCode`，`>= 500` 时用与 backend 相同的字段记录 `response_already_sent`（`requestId`、`statusCode`、`code`、`exception` 类名），再 `adapter.end(response)`。
- 两个应用的 `invalidInput` 目前是两份实现（backend 无 zod）。保持两份但行为对齐；不提取共享包，避免为约 30 行函数扩大 `@workspace/*` 边界。

### 4. 测试接缝：守卫、时钟、Supabase 边界

- `AppModule` 改为 `providers: [SessionGuard, ...]` + `{ provide: APP_GUARD, useExisting: SessionGuard }`，保留默认全局鉴权，同时允许测试 `.overrideProvider(SessionGuard)`。
- 时钟：新增 `SESSION_CLOCK` token（`Symbol`），默认 `Date.now`，在 `AuthModule` 中提供并注入 `SessionStore`、`SessionService`、`AuthService`；`SessionStore` 构造函数保留可选时钟参数以兼容现有单测，但 Nest 容器用 token 注入。`SessionService.getSession` 的 `expiresAt - this.now()` 与 `AuthService.toTokens` 的 `expires_in` 回退都改用注入时钟，并补 `REFRESH_SKEW_MS` 边界（`<= 60000` 刷新、`> 60000` 不刷新）及“续期等待期间会话已删”分支。
- `auth.http.spec.ts` 拆分：按 CORS/健康检查、OpenAPI、守卫 401、登录校验、登录成功/失败家族、注册三路由各状态、会话查询与续期、登出、日志脱敏与访问日志等拆成独立 `it`，每个用例用自己的 `beforeEach` 构造状态与 mock；HTTP 层改为覆盖 `SUPABASE_CLIENT_FACTORY` 返回假的 Supabase auth 客户端（只模拟外部边界），让真实 `AuthService`、mapper、`SessionService` 经过路由。保留一条端到端 happy path。
- 失败映射测试同时断言 `getStatus()` 与 `body.code`/`body.message`，新增 `toSignupSendException`、`isOtpRejection` 用例。

### 5. 生产基线：关闭钩子、JSON 日志、监听地址

- 两个 `main.ts` 在 `listen` 前调用 `app.enableShutdownHooks()`；测试可以断言 `bootstrap` 后的应用暴露关闭钩子行为，不通过子进程发信号。
- 日志：两个 `main.ts` 用 `new ConsoleLogger({ json: !process.stdout.isTTY || !process.stderr.isTTY, logLevels: ["log", "warn", "error", "fatal"], redact: [...] })` 创建应用（终端保留 Nest 彩色文本，stdout 或 stderr 重定向到管道 / 日志采集才输出 JSON 行；`redact` 至少覆盖 `password`、`authorization`、`x-session-id`、`apikey`）。中间件与过滤器把对象改为 `logger.log("请求完成", { requestId, ... })` 形式；现有测试断言 `toHaveBeenCalledWith(expect.objectContaining({...}))` 需改为匹配消息与第二参数或统一成单个结构化对象（实现时二选一并同步全部断言）。
- backend `app.listen(config.BACKEND_PORT, "127.0.0.1")`，与 BFF 一致；`apps/backend/README.md` 与 `AGENTS.md` 记录该约束。

### 6. 覆盖率与导出脚本验证

- backend `vitest.config.ts` 的 `coverage.exclude` 增加 `src/**/__tests__/**`，不再把 `create-http-test-app.ts` 计入源码覆盖率。
- BFF `export-openapi.ts` 目前被排除在覆盖率外且 CI 不运行。新增一个 spec 通过临时目录参数或导出函数调用写出流程并与 `openapi.json` 对比；`export-openapi.ts` 把路径/写入核心抽为可导入函数，脚本入口只做进程调用。若抽取后仍无法在无 env 的测试中运行，则保留脚本并在 `test` 脚本后追加 `pnpm --filter bff openapi:export && git diff --exit-code apps/bff/openapi.json` 的校验方式，在实现时选更不侵入的一个并记录。

### 7. 文档与清单对齐

- 四处 `@workspace/vitest-config/base` 改为 `@workspace/vitest-config`（`apps/backend/AGENTS.md`、`apps/bff/AGENTS.md`、`packages/config/README.md`、`packages/request/README.md`，归档变更不动）。
- 所有 workspace 包 `engines.node` 从 `>=26.12.1` 改为 `>=26.13.1`，与根 `package.json`、`.nvmrc`、README 对齐；`pnpm sherif` 校验。
- 根 `AGENTS.md:107` 的 BFF 分层改为实际目录 `config/`、`common/`、`modules/`、`scripts/`；同步 `apps/bff/AGENTS.md` / `README.md` 与 `apps/backend/AGENTS.md` / `README.md` 中关于超时变量、JSON 日志、关闭钩子、监听地址、`SessionGuard` 注册方式、`SESSION_CLOCK` 与测试结构的说明。

## Risks / Trade-offs

- 映射上移改变 `AuthService` 的抛出类型（`PublicHttpError` 而非原始 Supabase 错误），`auth.service.spec.ts` 里“原样抛出 Supabase 错误”断言会失败 → 改为断言映射后的 `PublicHttpError` 状态与 `code`，并保留一个未映射错误回落 502 的用例。
- `global.fetch` 包装函数影响 `auth-js` 的所有请求；若测试桩按精确参数断言 `fetch` 调用会失败 → 断言用 `expect.objectContaining` 并显式验证 `signal` 实例。
- `redact` 只对结构化参数中的键生效，不处理已拼进消息字符串的文本 → 现有日志本就不拼入凭证，测试继续断言日志调用不含 `fixture-secret`/`sessionId`。
- 把 `auth.http.spec.ts` 拆成多用例后 Supabase 替身的调用顺序假设失效 → 每个用例新建替身并设置自己需要的返回值，不再依赖跨用例调用序列。
- `enableShutdownHooks()` 在测试里会让 Nest 注册进程信号监听 → 测试只对生产 `main` 走这条路径，`bootstrap` 测试不调用 `listen` 或显式 `app.close()` 清理。
- `BFF_UPSTREAM_TIMEOUT_MS` 新增环境变量：`turbo.json` 严格模式未转发时会读不到 → 三处 `env` 列表与 `.env.example` 同步，`config.spec.ts` 验证默认值。

## Migration Plan

1. 基线：跑 `pnpm --filter backend test`、`pnpm --filter bff test` 记录现有结果。
2. BFF 错误映射：`AuthWeakPasswordError`、映射上移、超时配置与 `global.fetch` 包装；更新 `auth.service.spec.ts`、`auth-error.mapper.spec.ts`、`auth.controller.spec.ts`。
3. BFF 健壮性：`invalidInput` 空值保护、`HttpExceptionFilter` 的 headers-sent 日志、`SessionGuard` `useExisting`、`SESSION_CLOCK` 注入；更新对应单测。
4. BFF HTTP 测试拆分与 Supabase 边界替身；补 headers-sent、时钟边界、错误码断言。
5. 两个应用的生产基线：关闭钩子、JSON 日志、backend 回环监听、vitest 覆盖率排除与 `export-openapi` 验证。
6. 文档与 `engines.node` 对齐；运行 `pnpm --filter backend test`、`pnpm --filter bff test`、`check-types`、`lint`、`format`、`build`、`knip`、`sherif`、`openspec validate --all --strict`，若 `openapi.json` 变化则重新导出。
7. 回滚：各项改动相互独立，可按提交回滚；无数据库与对外协议变更（仅在既有契约场景上修正行为）。
