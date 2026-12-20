# Tasks

## 1. 基线

- [x] 1.1 运行 `pnpm --filter backend test`、`pnpm --filter bff test` 并记录当前结果；确认 `apps/bff/openapi.json` 与 `git diff --exit-code` 干净，作为后续对比基线。

## 2. BFF 上游错误映射与超时

- [x] 2.1 在 `apps/bff/src/modules/auth/mappers/auth-error.mapper.ts` 用 `isAuthWeakPasswordError` 处理弱密码错误并返回 400 `weak_password`（`toHttpException` 与 `toSignupSendException` 入口），保留 `isAuthApiError` 下旧分支；在 `auth-error.mapper.spec.ts` 增加 `new AuthWeakPasswordError(...)` 用例并断言状态与 `code`，验证 `pnpm --filter bff test` 通过。
- [x] 2.2 把上游错误映射上移到服务层：`AuthService.register` 识别重复注册时直接抛 `duplicateSignup()` 并返回 `void`，`signIn`/`resendSignupCode`/`verifySignupCode`/`refresh` 抛 `PublicHttpError`；`AuthController` 只保留一次服务调用与会话建立；更新 `auth.controller.spec.ts` 与 `auth.service.spec.ts` 的断言（映射后状态与 `code`、未映射错误回落 502），验证 `pnpm --filter bff test` 通过。
- [x] 2.3 给上游调用加超时：`bffEnvSchema` 增加 `BFF_UPSTREAM_TIMEOUT_MS`（默认 10000），`createSupabaseClient` 用 `global.fetch` 注入 `AbortSignal.timeout` 包装，`revokeSupabaseSession` 的 `fetch` 同样带超时，`toHttpException` 兼容 `TimeoutError`；同步 `.env.example`、`turbo.json` 的 `env` 列表与 `config.spec.ts` 默认值/自定义值用例；验证 `pnpm --filter bff test` 与 `pnpm --filter bff build` 通过。

## 3. BFF 错误响应与测试接缝

- [x] 3.1 BFF `invalidInput` 移植 backend 的 null/undefined/对象 key 空值保护（`apps/bff/src/common/exceptions/public-http-error.exception.ts`），并新增 `public-http-error.spec.ts` 覆盖 `null` 段、`{ key }` 对象段、缺 `key` 对象段与不安全路径；backend 补对象段用例；验证 `pnpm --filter bff test`、`pnpm --filter backend test` 通过。
- [x] 3.2 BFF `HttpExceptionFilter` 在 headers 已发送分支先计算状态码，5xx 记录 `response_already_sent` 错误日志再 `adapter.end(response)`，字段与 backend 对齐；在 HTTP 测试中增加“写完头后抛错”的替身路由并断言响应不被改写、日志有记录；验证测试通过。
- [x] 3.3 `AppModule` 将 `SessionGuard` 放进 `providers` 并用 `{ provide: APP_GUARD, useExisting: SessionGuard }` 注册；新增 `SESSION_CLOCK` token 默认 `Date.now`，`AuthModule` 提供给 `SessionStore`、`SessionService`、`AuthService` 使用；在 `session.service.spec.ts` 用注入时钟覆盖 `REFRESH_SKEW_MS` 边界（`<= 60000` 刷新、`> 60000` 不刷新）与续期期间会话被删的分支；验证 `pnpm --filter bff test` 通过。
- [x] 3.4 拆分 `auth.http.spec.ts` 为按路由/关注点的独立 `it`（CORS 与健康检查、OpenAPI、守卫 401、登录校验与成功/失败家族、注册三路由状态、会话查询与续期、登出、日志），每个用例独立创建 Supabase 替身；HTTP 层改为覆盖 `SUPABASE_CLIENT_FACTORY` 返回假 Supabase auth 客户端以走真实 `AuthService`/mapper/`SessionService`；每个用例断言公开 `code`/`fields`/`requestId`；验证 `pnpm --filter bff test` 通过且行覆盖率 ≥ 95%。
- [x] 3.5 补齐映射与分支测试：`auth-error.mapper.spec.ts` 覆盖 `email_address_invalid`、`email_address_not_authorized`、`isOtpRejection`、`toSignupSendException` 与超时/AbortError，断言 `code` 与 `message`；验证 `pnpm --filter bff test` 通过。

## 4. 两个 Nest 应用的生产基线

- [x] 4.1 两个 `main.ts` 在 `listen` 前调用 `app.enableShutdownHooks()`；backend `app.listen(config.BACKEND_PORT, "127.0.0.1")`；验证 `pnpm --filter backend build` 与 `pnpm --filter bff build` 通过。
- [x] 4.2 两个 `main.ts` 用 `new ConsoleLogger({ json: true, logLevels: ["log", "warn", "error", "fatal"], redact: [...] })`（至少 `password`、`authorization`、`x-session-id`、`apikey`）；中间件与过滤器的日志改为短消息 + 结构化参数；更新 `bootstrap.http.spec.ts`、`health.http.spec.ts`、`auth.http.spec.ts` 中受影响的 Logger spy 断言；验证 `pnpm --filter backend test` 与 `pnpm --filter bff test` 通过。
- [x] 4.3 backend `vitest.config.ts` 覆盖率排除 `src/**/__tests__/**`（并在 `coverage.include` 排除测试辅助文件），验证 `pnpm --filter backend test` 行覆盖率 ≥ 95%；BFF 为 `export-openapi.ts` 增加可测试的写出核心并在 spec 中与 `openapi.json` 对比（或在 `test` 脚本后做 `openapi:export` 加 `git diff --exit-code` 校验），验证 CI 路径能捕获快照漂移且现有用例通过。

## 5. 文档与清单对齐

- [x] 5.1 把四处 `@workspace/vitest-config/base` 文档改为 `@workspace/vitest-config`（`apps/backend/AGENTS.md`、`apps/bff/AGENTS.md`、`packages/config/README.md`、`packages/request/README.md`），`grep` 确认不再命中。
- [x] 5.2 所有 workspace 包 `engines.node` 从 `>=26.12.1` 改为 `>=26.13.1`；运行 `pnpm sherif` 通过，并确认 `sherif` 对 `engines` 与根一致。
- [x] 5.3 更新文档：根 `AGENTS.md` 的 BFF 分层行改为 `config/`、`common/`、`modules/`、`scripts/`；`apps/bff/AGENTS.md`/`README.md` 记录 `BFF_UPSTREAM_TIMEOUT_MS`、JSON 日志、关闭钩子、`SessionGuard` `useExisting`、`SESSION_CLOCK` 与 HTTP 测试结构；`apps/backend/AGENTS.md`/`README.md` 记录回环监听、关闭钩子与覆盖率排除；`doc/development.md` 的环境变量表补新变量；验证所有文档路径与变量名存在。

## 6. 集成验证

- [x] 6.1 运行 `pnpm --filter backend test`、`pnpm --filter bff test`、`pnpm --filter backend check-types`、`pnpm --filter bff check-types`、`pnpm --filter backend lint`、`pnpm --filter bff lint`、`pnpm --filter backend format`、`pnpm --filter bff format`、`pnpm --filter backend build`、`pnpm --filter bff build`，全部退出 0，行覆盖率 ≥ 95%。
- [x] 6.2 运行 `pnpm knip`、`pnpm sherif`、`pnpm exec openspec validate --all --strict`，全部通过；确认无新增运行时依赖；若 `openapi.json` 有变更则已重新导出并提交。
- [x] 6.3 按仓库验证清单启动两个服务做冒烟：`curl http://127.0.0.1:5000/health`、`curl http://127.0.0.1:5000/docs-json`、`curl http://127.0.0.1:4000/health`、`curl -i http://127.0.0.1:4000/auth/session` 返回 401；确认 backend 未监听非回环地址（`netstat` 或响应地址）后停止进程。

## Workflow follow-up

- 评审与验证完成后归档本变更。
- 归档后确认 `bff-http-boundary`、`bff-auth-api`、`bff-signup-api` 与 `backend-http-boundary` 主规格已合并本变更的差量。
- 审查中标为待定项（会话空闲清扫、BFF 本地限流、测试模块关闭、`app.init()` 替代 `listen(0)`）留待后续变更评估。
