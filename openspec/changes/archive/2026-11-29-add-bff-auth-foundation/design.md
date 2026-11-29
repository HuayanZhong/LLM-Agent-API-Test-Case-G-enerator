# Design

## Context

BFF 当前只有 `GET /health`、`src/config.ts` 与 `src/app.module.ts`，没有认证客户端、会话存储或可注入的配置对象。`main.ts` 在 bootstrap 里直接调用 `loadConfig()`，模块内部拿不到同一份配置。前端是静态导出 + Electron，认证最终要走“渲染进程 → BFF → Supabase Auth”的链路（见提案与已定规范），因此 BFF 必须先具备：Supabase 客户端、会话表、认证服务与配置注入点。

本变更只铺结构，端点、守卫、限流和 backend 调用都不在范围内。

## Goals / Non-Goals

**Goals:**

- 用一份配置对象贯穿启动与模块，避免 `loadConfig()` 在多处重复解析。
- 建立 `auth/` 模块边界：Supabase 客户端、会话存储、认证服务各司其职，可在无网络条件下单测。
- 依赖只装本次能真正引用到的包，保持 `knip` 与 `sherif` 绿灯。
- 会话 id 的生成、存取与过期规则一次定死，后续端点直接复用。

**Non-Goals:**

- 不新增 HTTP 端点，不写 controller、guard、DTO、`ValidationPipe`。
- 不调用 backend，不实现 `x-internal-token` / `x-user-id` 的发送与校验（变量先声明）。
- 不连 Postgres，不引入 ORM。
- 不持久化会话；BFF 重启即失效。
- 不改前端与 Electron。

## Decisions

### D1. 只装 `@supabase/supabase-js`，验证类依赖后置

`@supabase/supabase-js` 在本次的客户端工厂与会话刷新里立即被引用；`class-validator` / `class-transformer` 只在 controller 的 `ValidationPipe` 里发挥作用，本次没有 controller，装了会被 `knip` 判为未使用依赖。两者随端点变更一起安装。

替代方案：一次装齐三个依赖 → 需要同时造出无用的 DTO 才能骗过 `knip`，等于把死代码提交进仓库，否决。

### D2. 配置用 `ConfigModule` 注入，不引入 `@nestjs/config`

新增 `src/config/config.module.ts`，用 `@Global()` 注册：

```ts
@Global()
@Module({
  providers: [{ provide: BFF_CONFIG, useFactory: () => loadConfig() }],
  exports: [BFF_CONFIG],
})
export class ConfigModule {}
```

`main.ts` 改为 `app.get(BFF_CONFIG)` 取端口；`auth/` 直接注入 `BFF_CONFIG`，不需要逐个模块 import `ConfigModule`。测试用 `overrideProvider(BFF_CONFIG)` 注入固定值，不再依赖 `process.env`。

替代方案：

- 每个调用点各自 `loadConfig()`：同一进程解析多次，测试替身难注入。
- `@nestjs/config`：多一个依赖，且与 `@workspace/config` 的 `EnvError` 语义重复。
- `AuthModule.forRoot(config)`：调用方仍需先拿到配置，绕一圈。
- 在 `AppModule` 里直接 provide：`AuthModule` 就得反向依赖根模块，边界不清。

### D3. 会话存储为进程内 `Map`，id 用 256-bit 随机串

```ts
interface StoredSession {
  userId: string
  email: string
  accessToken: string
  refreshToken: string
  expiresAt: number // access token 到期时间，毫秒
  createdAt: number
  lastSeenAt: number
}
```

- `create(input)` 用 `crypto.randomBytes(32).toString("base64url")` 生成 id，返回 id 与过期时间。
- `get(id)` 命中时刷新 `lastSeenAt`；超过空闲上限（24h）视为失效并删除。
- `remove(id)` 幂等。
- `size` 供测试与后续指标使用。

选择内存而不是持久化：单用户桌面应用，BFF 与窗口同生命周期；持久化会引入加密落盘或 Redis，本变更不需要。替代方案 ORM / SQLite / Redis 均否决。

### D4. Supabase 客户端是无状态的单例

```ts
createClient(url, publishableKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
})
```

会话由 `SessionStore` 管理，客户端不保存任何状态；`refreshSession`、`signOut` 等方法由 `AuthService` 显式传入 token。这样同一个客户端可服务多个会话，测试也只需替换客户端 provider。

### D5. `AuthService` 只做领域方法，不感知 HTTP

本次提供三个方法：

- `signIn(email, password)` → 调 `signInWithPassword`，返回 `{ userId, email, accessToken, refreshToken, expiresAt }`
- `refresh(refreshToken)` → 调 `refreshSession`，返回新的 token 组
- `signOut(accessToken)` → 调 Supabase Auth REST `POST /auth/v1/logout`（`apikey` + `Bearer <accessToken>`）。不用 SDK 的 `auth.signOut()`：它只作用于客户端内存里的当前会话，多会话时吊销的不是传入 token 对应的那一个。失败向上抛出，由调用方决定是否仍清理本地会话。

错误不在此处翻译成 HTTP 状态码；端点变更再统一映射。本次方法通过注入的客户端替身测试成功与失败路径。

### D6. 模块结构

```text
apps/bff/src/
  main.ts
  app.module.ts            # 根装配：ConfigModule + HealthModule + AuthModule
  config/                  # 基础设施层
    config.ts              # schema、loadConfig、BFF_CONFIG token、BffConfig 类型
    config.module.ts       # @Global()，provide BFF_CONFIG
    config.spec.ts
  types/                   # 跨模块共享的领域类型；不进 packages/types
    auth.types.ts          # AuthTokens、StoredSession、CreateSessionInput
  modules/                 # 功能模块
    health/
      health.controller.ts # 原 AppController，路由 GET /health 不变
      health.controller.spec.ts
      health.module.ts
    auth/
      auth.module.ts
      auth.service.ts
      auth.service.spec.ts
      session-store.ts
      session-store.spec.ts
      supabase-client.ts
      supabase-client.spec.ts
```

分层规则：`modules/` 只放功能模块；`config/` 放环境变量与配置装配；`types/` 放 BFF 内部的会话类型，模块目录内不再散落 `interface`。前端可见的 `AuthUser` / `AuthSession` 放 `@workspace/types` 的 `api/` 层，供后续前端与 BFF 控制器共同引用。`AuthTokens` / `StoredSession` **不进 `packages/types`**：它们携带 access / refresh token，而共享类型包会被前端消费，放进去等于鼓励跨端传递 token。`health` 独立成模块，让 `AppModule` 只做装配；`BFF_CONFIG` 由全局配置模块提供。

### D7. 目录形态跟随 Nest CLI，但生成结果要按仓库规范补齐

Nest CLI 默认把模块生成到 `src/<name>/`；本仓库统一收进 `src/modules/`，生成时用 `--path src/modules`（例如 `nest g module auth --path src/modules`）让产物直接落到约定位置。生成器仍不满足本仓库的三条约束：

1. 相对 import 不带 `.js` 后缀（ESM + `nodenext` 要求必须带）；
2. 生成的 spec 面向 Jest 全局（本仓库用 Vitest，需要显式 `import { describe, expect, it }`）；
3. 引号与分号风格由 Oxfmt 统一。

因此允许用 `nest g` 生成骨架，但生成后必须补齐上述三点；文件较小时也可以直接手写。两种方式只能选一种，不混用。

### D8. 新增配置变量的语义

| 变量 | 工厂 | 默认 | 说明 |
|---|---|---|---|
| `SUPABASE_URL` | `envUrlString()` | 无，必填 | 项目地址 |
| `SUPABASE_PUBLISHABLE_KEY` | `envString()` | 无，必填 | 只进 BFF |
| `BFF_INTERNAL_TOKEN` | `envString().min(32)` | 无，必填 | 与 backend 共享 |
| `BACKEND_URL` | `envUrlString()` | `http://127.0.0.1:5000` | 后续内部调用 |

必填变量缺失会让 BFF 启动失败，这是 `shared-config` 已定义的 fail-fast 语义，不新增规格。

### D9. 文档与配置同步

新增依赖与环境变量触发文档同步：根 `.env.example`、`turbo.json` 的 `dev` / `test` / `build` 任务 `env`、`apps/bff` 的 `README.md` / `CLAUDE.md` / `AGENTS.md`、根 `README.md` / `CLAUDE.md` / `AGENTS.md`、`openspec/config.yaml` 的当前状态。

## Risks / Trade-offs

- [依赖未使用导致 `knip` 失败] → 本次只装 `@supabase/supabase-js`，且工厂、服务与测试都真实引用它。
- [`pnpm` 的 `minimumReleaseAge: 1440` 可能拒绝刚发布的版本] → 先用 `^2.119.2`；若安装被拒，回退到满足政策的最近版本并记录。
- [新增必填变量会让现有 `pnpm dev` 在未配置 `.env` 时启动失败] → 属于预期的 fail-fast；在 `.env.example` 与 README 写清必填项，测试用注入值。
- [内存会话重启即失效] → 已接受；需要“记住我”时另立变更，不在本次引入持久化。
- [会话空闲超时值（24h）是拍的] → 先作为常量集中定义，后续可按演示需要调整，不影响模块结构。

## Migration Plan

1. 先重排目录（`config/`、`health/`），改 imports 与测试，跑 `pnpm --filter bff check-types` 与 `test`。
2. 再加依赖与环境变量，跑 `pnpm install` 与 `pnpm check-types`。
3. 再加 `auth/` 单元与模块测试，确保 `pnpm --filter bff test` 覆盖率 ≥ 95%。
4. 最后同步文档与 `turbo.json`，跑 `knip` / `sherif` / `openspec validate`。
5. 回滚：本变更纯增量加一次重排，`git revert` 即可；不涉及数据迁移或远端配置。

## Open Questions

- 会话空闲超时的最终值（当前 24 小时）是否要按演示场景调短，留到端点验收时确认，不影响结构。
