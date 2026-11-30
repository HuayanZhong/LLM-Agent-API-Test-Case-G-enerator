# Design

## Context

见 `proposal.md` 的 Why。当前事实：

- `apps/bff` 只有 `GET /health`；`modules/auth` 已有 `AuthService`（`signIn` / `refresh` / `signOut`）、`SessionStore`（`create` / `get` / `remove`）与无状态 Supabase 客户端，没有 controller、guard 或 HTTP 错误映射。
- `main.ts` 目前只有 `NestFactory.create` + `listen`，没有全局 pipe，也没有 CORS。
- NestJS 12.5.1 内置 `StandardSchemaValidationPipe`：它从参数元数据的 `schema` 字段取 schema，调用其 `~standard.validate()`；`@Body({ schema })` 正是写入该元数据的入口。
- `zod@4.6.7` 已在 `pnpm-workspace.yaml` 的 `backend` catalog（`packages/config` 在用），其对象实现 `~standard.validate`，返回 `{ value }` 或 `{ issues }`。
- Electron 生产态的 `app://` 已按 `standard: true` 注册，渲染进程对它发起的跨源请求会带 `Origin: app://bundle`。

## Goals / Non-Goals

**Goals:**

- 三个端点的请求/响应形状、状态码与跨源行为符合 `specs/bff-auth-api/spec.md`。
- 输入校验、全局 pipe 注册与 CORS 配置一次到位，不留“接线时再补”。
- `AuthService` 的现有方法语义不变；HTTP 语义只在 controller / mapper / guard 层引入。
- 不新增运行时依赖（复用 catalog 里的 `zod`）。

**Non-Goals:**

- 不做前端接线、注册 / 验证码端点、backend 调用、限流、会话持久化。
- 不引入 cookie 会话、JWT 签发的本地会话，或自定义错误信封。
- 不把 Zod schema 放进 `@workspace/types`；入参契约留在 BFF 包内。

## Decisions

### D1 会话凭证走 `x-session-id` 头

渲染进程把登录拿到的 `sessionId` 放进 `x-session-id` 请求头；BFF 的 guard 只认这个头。

替代方案：

- **HttpOnly cookie**：开发态是 `http://localhost:3000 → http://127.0.0.1:4000`，打包态是 `app://bundle → http://127.0.0.1:4000`。后者不是 special scheme 的 http 源，cookie 的 `SameSite` / `Secure` 组合不可靠；还要在桌面端处理 cookie 清理与进程重启语义。否决。
- **`Authorization: Bearer <sessionId>`**：语义上像 bearer token，容易与将来的 Supabase access token 混淆；答辩与排障时无法一眼区分“这是 BFF 会话 id，不是 JWT”。否决。
- **URL 查询参数**：会进日志与历史记录，且缓存语义更差。否决。

代价：所有认证请求都会触发预检（自定义头 + JSON 头），因此 CORS 必须配置正确（见 D7）。

### D2 校验用 Zod + Nest 12 的 `StandardSchemaValidationPipe`

```ts
// modules/auth/auth.schema.ts
import { z } from "zod"

export const loginBodySchema = z.object({
  email: z.email(),
  password: z.string().min(6),
})

export type LoginBody = z.infer<typeof loginBodySchema>
```

```ts
// modules/auth/auth.controller.ts
@Post("login")
login(@Body({ schema: loginBodySchema }) body: LoginBody) { ... }

// main.ts
app.useGlobalPipes(new StandardSchemaValidationPipe())
```

要点：

- 全局 pipe 只在 `main.ts` 注册一次；`@Body({ schema })` 负责把 schema 挂到参数元数据。两者缺一不可，属于本变更的完成条件，不是“可选优化”。
- pipe 默认 `transform: true`，返回的是 Zod 解析后的值；`z.object` 默认剔除未知字段，controller 拿到的是干净对象。
- 校验失败由 pipe 抛 400，`message` 为数组，字段路径前缀形如 `email: Invalid email address`；不额外翻译，前端只按状态码给文案。
- `@Session()` 这类自定义参数装饰器默认不被该 pipe 校验（`validateCustomDecorators: false`），正好避免对 guard 注入的对象做多余校验。

替代方案：

- **`class-validator` + `class-transformer` + `ValidationPipe`**：多两个依赖、DTO 要写装饰器类，而仓库已经在用 Zod（`@workspace/config`、将来的 Case IR）；同一套校验语义出现两种写法。否决。
- **手写 if 判断**：字段一多就散落，错误信息也不统一。否决。
- **`nestjs-zod` 第三方包**：Nest 12 已内置 Standard Schema 支持，没必要再加一层。否决。

### D3 `SessionStore.update` 与 60 秒续期阈值

```ts
update(id: string, tokens: AuthTokens, at: number = this.now()): boolean
```

只覆盖 token 三件套（`accessToken` / `refreshToken` / `expiresAt`），保留 `createdAt` / `lastSeenAt`；id 不存在返回 `false`，不抛错。

`GET /auth/session` 的流程：

```text
guard: 读取 x-session-id -> store.get(id) -> 不存在则 401 -> 挂到 request
controller:
  if (session.expiresAt - now <= 60_000):
      try   tokens = authService.refresh(session.refreshToken)
      catch store.remove(id) -> 401
      store.update(id, tokens)
  return { sessionId, user: session.user }
```

60 秒是提前量常量 `REFRESH_SKEW_MS`，与 `SESSION_IDLE_TTL_MS` 并列放在 `session-store.ts` 或 auth 常量文件，便于测试注入时钟。

替代方案：

- **每次请求都刷新**：会把 Supabase 的 refresh 配额打满，且大多数请求不需要。否决。
- **在 guard 里刷新**：guard 变成有副作用的组件，登出以外的未来端点都会被动刷新；本变更只有 `GET /auth/session` 需要，放在 controller 更清楚。否决。

### D4 `SessionGuard` + `@Session()` 装饰器

```text
SessionGuard.canActivate
  -> headers["x-session-id"] 缺失 -> 401
  -> sessions.get(id) 为空或空闲超时 -> 401
  -> 把 StoredSession 挂到 request.session
  -> true
```

`@Session()` 是一个 `createParamDecorator`，只负责从 request 读取已挂载的会话，不重复查表。guard 与装饰器共用 `SESSION_HEADER = "x-session-id"` 常量。

替代方案：controller 自己读两次头 + 两次 `store.get` → 重复查表、两处错误分支；middleware 改装 `request` → Nest 里 guard 才是惯用位置。否决。

`POST /auth/logout` **不使用** guard：规格要求重复登出与未知 id 都返回 204。controller 直接读头，命中就删 + 尽力吊销，永远 204（缺头也 204，视为无事可做）。

### D5 错误映射独立成纯函数

```ts
// modules/auth/auth-error.mapper.ts
export function toHttpException(error: unknown): HttpException
```

| 上游信号 | 返回 |
|---|---|
| `invalid_credentials` | 401“邮箱或密码错误” |
| `email_not_confirmed` | 403“邮箱尚未验证” |
| `user_banned` | 403“账号不可用” |
| `over_request_rate_limit` / `over_email_send_rate_limit` / status 429 | 429“请求过于频繁” |
| `refresh_token_not_found` / `refresh_token_already_used` / `session_not_found` / `session_expired` | 401（调用方删除会话） |
| `isAuthRetryableFetchError` / `TypeError`（fetch 失败）/ `AbortError` | 503“认证服务不可用” |
| 其余 `AuthApiError` | 502“认证服务返回异常” |

规则：

- 一律用固定中文消息，**不回显** Supabase 的 `error.message`、项目 URL 或 publishable key。
- 纯函数、无 Nest 请求上下文，表驱动单测。
- 映射在 controller 的 catch 里调用；`AuthService` 继续抛原始错误，保持 D5（上一变更）的语义。

### D6 登出顺序

```text
id = header
session = id ? store.get(id) : undefined
session && store.remove(id)          // 先删本地，保证后续失败不复活会话
session && await authService.signOut(session.accessToken).catch(logger.warn)
return 204
```

`AuthService.signOut` 失败只记录 warn 日志；这是“本地登出成功、上游吊销尽力而为”的取舍，符合规格里的幂等 204。

### D7 CORS 用常量，不新增环境变量

```ts
// src/config/cors.ts
export const ALLOWED_ORIGINS = ["http://localhost:3000", "app://bundle"]
export const corsOptions: CorsOptions = {
  origin: ALLOWED_ORIGINS,
  methods: ["GET", "POST"],
  allowedHeaders: ["content-type", "x-session-id"],
  credentials: false,
  maxAge: 600,
}
```

`main.ts` 调 `app.enableCors(corsOptions)`。`@nestjs/platform-express` 已带 `cors` 依赖，不新增包。

替代方案：

- **`BFF_CORS_ORIGINS` 环境变量**：桌面端只有这两个源，加变量要同步 `.env.example` / `turbo.json` / 三份文档，收益为零。缺陷是自定义 3000 端口时需改常量；已接受。
- **反射请求 Origin**：等于对所有来源开放，且本地 BFF 无鉴权预检保护，否决。

`app://bundle` 的 Origin 需要在打包态实测（见 tasks 的验收项）；若 Chromium 实际发送 `Origin: null`，把白名单按实测结果补一项 `"null"`，不改变端点契约。

### D8 依赖与目录

```text
apps/bff/src/
  main.ts                     # + useGlobalPipes(StandardSchemaValidationPipe) + enableCors(corsOptions)
  config/
    cors.ts                   # 白名单与 CorsOptions
    cors.spec.ts
  modules/auth/
    auth.controller.ts        # POST /auth/login、GET /auth/session、POST /auth/logout
    auth.controller.spec.ts
    auth.schema.ts            # loginBodySchema / LoginBody
    auth.schema.spec.ts
    auth-error.mapper.ts      # toHttpException
    auth-error.mapper.spec.ts
    session.guard.ts          # SESSION_HEADER / SessionGuard / Session 装饰器
    session.guard.spec.ts
    session-store.ts          # + update
    session-store.spec.ts     # + update 分支
```

- `apps/bff/package.json` 仅新增 `"zod": "catalog:backend"`；不装 `class-validator` / `class-transformer` / `nestjs-zod`。
- `@standard-schema/spec` 是 `@nestjs/common` 的传递依赖，只在 Nest 的类型里出现，不直接 import。
- `AuthModule` 的 providers 增加 `SessionGuard`；controller 由 `AuthModule` 声明，`AppModule` 不变。
- `@workspace/types` 不改：`AuthSession` 直接作为返回值类型标注。

### D9 测试策略

- `auth.schema.spec.ts`：合法 / 邮箱格式错 / 密码过短 / 多余字段被剔除。
- `auth.controller.spec.ts`：直接调用 controller 方法（不启 HTTP），覆盖登录成功、凭据错误、未验证邮箱、限流、网络失败、会话命中、临近到期续期、续期失败删会话、logout 命中 / 未命中 / 缺头。Supabase 错误用 `AuthApiError` 构造真实实例，避免用普通 `Error` 假装。
- `session.guard.spec.ts`：用假 `ExecutionContext` 覆盖缺头、未知 id、命中并挂载。
- `auth-error.mapper.spec.ts`：表驱动，含未知错误回落 502。
- `session-store.spec.ts`：新增 `update` 覆盖与 `false` 分支，继续用假时钟。
- `cors.spec.ts`：断言白名单恰好两个源、`credentials: false`（防止有人后来改成 `true`）。
- `main.ts` 在 `coverage.exclude` 中，不在覆盖率统计内；全局 pipe / CORS 的接线由上面的常量测试 + 手工验收把关。
- 行覆盖率维持 ≥ 95%。

### D10 手工验收

```bash
pnpm dev -- --filter=bff
curl -i -X POST http://127.0.0.1:4000/auth/login -H 'content-type: application/json' -d '{"email":"...","password":"..."}'
curl -i http://127.0.0.1:4000/auth/session -H 'x-session-id: <id>'
curl -i -X POST http://127.0.0.1:4000/auth/logout -H 'x-session-id: <id>'
curl -i -X OPTIONS http://127.0.0.1:4000/auth/login -H 'Origin: http://localhost:3000' -H 'Access-Control-Request-Method: POST' -H 'Access-Control-Request-Headers: content-type,x-session-id'
```

真实 Supabase 账号需要在本地准备一个已注册用户；没有账号时用 Supabase 控制台创建，不写进仓库。

## Risks / Trade-offs

- [`app://bundle` 的 Origin 实测可能与预期不符] → 白名单常量集中一处，按实测结果补 `"null"` 或实际值；端点契约不变。
- [全局 pipe 对所有未来端点生效] → 有意为之；没有 schema 的参数不受影响。
- [硬编码 CORS 白名单在换端口时失效] → 已接受；README 写明开发态必须用 3000。
- [Supabase 错误码表随上游变化] → 未知错误回落 502，不会把上游文本透出；新增映射只改 mapper。
- [会话 id 出现在渲染进程的 sessionStorage / 请求头] → 它不是 Supabase token，且 BFF 只监听本机；风险面小于把 token 放前端。
- [登出缺头也返回 204] → 可能掩盖客户端 bug；由前端接线时自测覆盖，BFF 侧保持幂等语义。

## Migration Plan

1. `apps/bff/package.json` 加 `zod`，`pnpm install`。
2. `SessionStore.update` + 测试，先立住续期所需的数据结构。
3. `auth.schema.ts` / `auth-error.mapper.ts` / `session.guard.ts` 与单测。
4. `auth.controller.ts` + `AuthModule` 注册 + 单测。
5. `main.ts` 接全局 pipe 与 CORS，`config/cors.ts` + 单测。
6. 跑 `pnpm --filter bff test` / `build` / `lint` / `format`、`pnpm knip`、`pnpm sherif`。
7. 手工 curl 验收 + 打包态 Origin 实测。
8. 同步 BFF 三份文档、根 README / CLAUDE / AGENTS、`openspec/config.yaml`，加 changeset。

回滚：纯增量（新文件 + `main.ts` / `auth.module.ts` / `session-store.ts` 少量修改），`git revert` 即可；无数据迁移。
