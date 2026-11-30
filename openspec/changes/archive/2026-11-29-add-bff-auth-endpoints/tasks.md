# Tasks

## 1. 依赖与会话数据层

- [x] 1.1 在 `apps/bff/package.json` 的 `dependencies` 增加 `"zod": "catalog:backend"`，执行 `pnpm install`；确认 `pnpm-lock.yaml` 只新增 `apps/bff` 对 `zod` 的引用，未引入 `class-validator` / `class-transformer`
- [x] 1.2 为 `SessionStore` 增加 `update(id, tokens): boolean`：只覆盖 `accessToken` / `refreshToken` / `expiresAt`，保留 `createdAt` / `lastSeenAt`，id 不存在返回 `false`；`pnpm --filter bff test` 通过新增用例（覆盖命中、未知 id、字段保留）且行覆盖率 ≥ 95%

## 2. 输入校验与错误映射

- [x] 2.1 新增 `modules/auth/auth.schema.ts`（`loginBodySchema` + `LoginBody`）与 `auth.schema.spec.ts`；用例覆盖合法输入、邮箱格式错误、密码不足 6 位、多余字段被剔除，`pnpm --filter bff test` 通过
- [x] 2.2 新增 `modules/auth/auth-error.mapper.ts`（`toHttpException`）与表驱动单测；覆盖 `invalid_credentials`、`email_not_confirmed`、`user_banned`、限流、refresh token 失效、网络失败、未知错误回落 502，并断言消息不含上游原文

## 3. 会话守卫

- [x] 3.1 新增 `modules/auth/session.guard.ts`：`SESSION_HEADER = "x-session-id"`、`SessionGuard`（缺头 / 未知 id / 空闲超时 → 401，命中则把 `StoredSession` 挂到 request）、`@Session()` 参数装饰器；`session.guard.spec.ts` 用假 `ExecutionContext` 覆盖三条失败分支与命中分支

## 4. 认证端点

- [x] 4.1 新增 `modules/auth/auth.controller.ts`：`POST /auth/login`（`@Body({ schema: loginBodySchema })`，成功后 `store.create` 并返回 `AuthSession`）、`GET /auth/session`（`@UseGuards(SessionGuard)`，临近 60 秒续期、失败删会话返回 401）、`POST /auth/logout`（不挂 guard，命中就先删本地再尽力吊销，恒返回 204）；在 `AuthModule` 声明 controller 并注册 `SessionGuard`，`pnpm --filter bff build` 退出 0
- [x] 4.2 新增 `auth.controller.spec.ts`：以替身注入 `AuthService` / `SessionStore`，覆盖登录成功、凭据错误 401、未验证邮箱 403、限流 429、网络失败 503、会话命中、续期分支、续期失败删会话、logout 命中 / 未命中 / 缺头三种 204；`pnpm --filter bff test` 通过且行覆盖率 ≥ 95%

## 5. 启动配置

- [x] 5.1 新增 `src/config/cors.ts`（`ALLOWED_ORIGINS` 恰为 `http://localhost:3000` 与 `app://bundle`，`allowedHeaders` 含 `content-type` 与 `x-session-id`，`credentials: false`）与 `cors.spec.ts` 断言上述选项
- [x] 5.2 `main.ts` 注册 `app.useGlobalPipes(new StandardSchemaValidationPipe())` 与 `app.enableCors(corsOptions)`；`pnpm --filter bff build` 退出 0，启动后 `OPTIONS /auth/login` 带 `Origin: http://localhost:3000` 返回匹配的 `Access-Control-Allow-Origin`，带未授权 Origin 时不返回该头

## 6. 集成验证

- [x] 6.1 在仓库根执行 `pnpm --filter bff test`、`pnpm --filter bff build`、`pnpm --filter bff lint`、`pnpm --filter bff format`、`pnpm check-types`、`pnpm knip`、`pnpm sherif`、`pnpm exec openspec validate --all`，全部退出 0
- [x] 6.2 用本地已注册账号启动 `pnpm dev -- --filter=bff`，按 design D10 的 curl 依次验证登录 200、会话查询 200、登出 204、登出后查询 401；粘贴实际响应作为验收记录
- [x] 6.3 在打包态（`pnpm --filter desktop make` 后运行产物，或等价的 `app://` 环境）发起一次认证请求，记录实际 `Origin` 值；若为 `null` 而非 `app://bundle`，按实测结果更新 `ALLOWED_ORIGINS` 并重跑 5.1 与 5.2

## 7. 文档与变更记录

- [x] 7.1 更新 `apps/bff/README.md` / `CLAUDE.md` / `AGENTS.md`：三个端点、`x-session-id`、Zod + `StandardSchemaValidationPipe` 的全局注册点、CORS 白名单、`SessionStore.update` 与续期语义；确认文中的命令与路径实际存在
- [x] 7.2 更新根 `README.md` / `CLAUDE.md` / `AGENTS.md` 与 `openspec/config.yaml` 的 `context`：把“尚未暴露认证端点”改为三个端点的现状，补上 CORS 只放行两个 Origin 的事实
- [x] 7.3 在 `.changeset/` 新增一条 minor 变更记录（`bff` 包），`pnpm changeset:status` 能列出该条目

## Workflow follow-up

- 实现与验收完成后按仓库流程归档本变更，归档前重跑 `openspec validate --all`。
