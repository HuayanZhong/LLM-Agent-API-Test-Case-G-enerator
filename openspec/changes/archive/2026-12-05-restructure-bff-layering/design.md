# Design

## Context

当前 BFF 的结构是 `main.ts` / `bootstrap.ts` / `app.module.ts` + `config/` + `http/` + `modules/{auth,health}/` + `types/` + `scripts/`。实际存在三个问题：

- `src/http/` 与 `config/http.ts` 重名，前者是横切 HTTP 边界，后者只放两个请求头常量。
- 模块内部文件归属不统一：controller / service 在模块根目录，schema 在 `schemas/`，外部适配在 `infrastructure/`，类型在根级 `types/`。
- `AuthController` 承担了会话建立、续期合并和退出编排，HTTP 层与用例层混在一起。

为确定目标结构，本次对照了以下真实开源项目的目录（通过 GitHub API 读取，不是文章转述）：

| 项目 | 实际分层 |
| --- | --- |
| Immich（`server/src`） | 顶层 `controllers/ services/ repositories/ dtos/ middleware/ queries/`，按技术层扁平 |
| Novu（`apps/api/src/app`） | 每个领域一个目录，内部有 `controller`、`module`、`dtos/`、`services/`、`usecases/` |
| Ghostfolio（`apps/api/src`） | `app/portfolio/`、`app/admin/` 等功能模块；根级另有 `filters/ guards/ interceptors/ middlewares/ errors/` |
| SensitiveMix/nestjs-bff-template | `common/{decorators,exception,filters,guards,middleware,pipes,providers}` + `modules/user` |
| rudemex/nestjs-starter | `users/{controllers,dtos,entities,services,users.module.ts}` |
| Sairyss/domain-driven-hexagon | `modules/user/{commands,queries,domain,database,dtos}` |

大部分 NestJS / BFF 项目采用“**`common/` 放横切 + `modules/<功能>/` 内部按角色分**”。本设计选择这一形态，不采用 Immich 的全局技术层摊平，也不采用 DDD 的每模块 `domain/application/infrastructure` 四层。

约束：

- BFF 使用 ESM，相对 import 必须带 `.ts` 后缀。
- BFF 不连业务数据库，不 import `apps/backend` 源码。
- `@workspace/types` 只允许 `import type`，且只放跨应用公开契约。
- 当前测试 73 项、行覆盖率门槛 95%，重构不得降低覆盖或改变 HTTP 契约。

## Goals / Non-Goals

**Goals:**

- 给 auth、health 和未来的 generation 模块一套统一、可复制的目录模板。
- 让 controller 只做 HTTP 映射，会话生命周期进入 service，Supabase 调用保持独立。
- DTO 类型显式命名、显式归属；schema 继续作为运行时校验与 OpenAPI 的唯一来源。
- 明确三层类型边界：`@workspace/types`（跨应用公开）、`common/types/`（BFF 内部跨模块）、`modules/*/types/`（模块内部）。
- 路由、状态码、错误码、响应体与 `openapi.json` 保持不变。

**Non-Goals:**

- 不引入 Clean / Hexagonal 的 `domain/application/infrastructure/presentation` 四层。
- 不在 BFF 增加 `entities/`、`repositories/`、`database/`；业务数据仍归 `apps/backend`。
- 不新增 `common/types/` 或 `common/utils/` 的实际代码；它们只是预留位置。
- 不改变认证语义、错误码、CORS、请求追踪或前端代码。
- 不抽取新的 workspace 包。

## Decisions

### 1. `common/` 放横切，`modules/<feature>/` 内部按角色分

目标结构：

```text
apps/bff/src/
├─ main.ts
├─ bootstrap.ts
├─ app.module.ts
├─ config/
│  ├─ config.ts
│  ├─ config.module.ts
│  ├─ cors.ts
│  ├─ headers.ts                     # 原 config/http.ts
│  ├─ openapi.ts
│  └─ __tests__/
├─ common/
│  ├─ decorators/
│  │  ├─ public-route.decorator.ts
│  │  └─ api-json-response.decorator.ts
│  ├─ exceptions/
│  │  └─ public-http-error.exception.ts
│  ├─ filters/
│  │  └─ http-exception.filter.ts
│  ├─ middleware/
│  │  └─ request-context.middleware.ts
│  ├─ guards/                        # 预留：全局守卫
│  ├─ interceptors/                  # 预留：自定义拦截器
│  ├─ pipes/                         # 预留：自定义管道
│  ├─ types/                         # 预留：BFF 内部跨模块类型
│  └─ utils/                         # 预留：通用纯函数
├─ clients/                          # 预留：backend HTTP / gRPC 客户端
├─ modules/
│  ├─ auth/
│  │  ├─ auth.module.ts
│  │  ├─ controllers/auth.controller.ts
│  │  ├─ services/
│  │  │  ├─ auth.service.ts
│  │  │  └─ session.service.ts
│  │  ├─ dtos/
│  │  │  ├─ credentials.schema.ts
│  │  │  ├─ login.schema.ts
│  │  │  ├─ registration.schema.ts
│  │  │  └─ auth-session.schema.ts
│  │  ├─ guards/session.guard.ts
│  │  ├─ mappers/auth-error.mapper.ts
│  │  ├─ providers/
│  │  │  ├─ supabase-client.factory.ts
│  │  │  └─ session.store.ts
│  │  ├─ types/auth.types.ts
│  │  └─ __tests__/
│  └─ health/
│     ├─ health.module.ts
│     ├─ controllers/health.controller.ts
│     ├─ dtos/health.schema.ts
│     └─ __tests__/
└─ scripts/export-openapi.ts
```

选择理由：

- 与 SensitiveMix BFF 模板、rudemex starter、Novu 的模块内结构一致，新人一眼能认出 controller / service / dto。
- 功能按目录聚合，未来加 `generation` 模块不会把文件散到全局 `controllers/`、`services/`。
- 比 Clean 四层少两级，符合 BFF 只做认证、会话和聚合的职责。

未采用的方案：

- **Immich 式全局技术层**：一个功能横跨 `controllers/`、`services/`、`repositories/`、`dtos/` 四个顶层目录，功能变多后定位成本高。
- **Clean / Hexagonal 四层**：当前 BFF 的领域只有会话与上游调用，`domain/` 几乎只有接口和实体，空层多于内容；复杂逻辑在 `apps/backend`。
- **保留现状只改名**：可以消掉重名，但解决不了模块内部 schema / infrastructure / types 归属不一致的问题。

### 2. `common/` 与 `config/` 的边界

| 目录 | 放什么 | 判断标准 |
| --- | --- | --- |
| `common/` | 每次请求都会用到的 HTTP 机制：装饰器、异常、过滤器、中间件 | 与具体业务无关，供所有模块复用 |
| `config/` | 启动时读取一次的配置与常量：env、CORS、Swagger、请求头 | 不参与单个请求的业务处理 |

`config/http.ts` 重命名为 `config/headers.ts`，因为它的内容只是 `SESSION_HEADER` 和 `REQUEST_ID_HEADER` 两个常量，与 `src/http/` 这个边界目录不是同一类东西。

### 3. 新增 `SessionService`，controller 只保留 HTTP 映射

| 组件 | 职责 |
| --- | --- |
| `AuthService` | 只调用 Supabase：登录、注册、重发、验证、刷新、吊销 |
| `SessionService` | 会话建立、读取、续期合并、续期写回、退出编排 |
| `AuthController` | 读 DTO、调用 service、把错误交给全局过滤器 |

`refreshOnce` 的并发合并 Map、`refresh` 的写回校验、`logout` 的“先删本地再吊销上游”都从 controller 移到 `SessionService`。这样 controller 不再持有 `refreshes` 状态，未来 generation 模块也不需要复制一套会话续期逻辑。

备选方案是继续留在 controller：改动最小，但 controller 会同时承担 HTTP 和用例编排，和“模块内 controller 只做 HTTP”的目标冲突。现有 `session-store.spec.ts`、`auth.controller.spec.ts`、`auth.http.spec.ts` 覆盖续期、并发和退出，足以支撑这次抽取。

### 4. DTO 使用显式类型 + `satisfies z.ZodType<T>`，不使用 `z.infer`

类型归属：

| 类型 | 位置 | 例子 |
| --- | --- | --- |
| 跨应用公开响应 | `packages/types`（`@workspace/types`） | `AuthUser`、`AuthSession`、`HealthResponse` |
| BFF 内部跨模块 | `apps/bff/src/common/types/`（预留） | 未来多个模块共用、前端不可见的类型 |
| 模块内部 | `apps/bff/src/modules/<feature>/types/` | `AuthTokens`、`StoredSession`、`RequestSession`、请求 DTO 类型 |

写法：

```ts
// modules/auth/types/auth.types.ts
export interface Credentials {
  email: string
  password: string
}

export type LoginBody = Credentials

export interface SignupEmailBody {
  email: string
}

export interface VerifySignupCodeBody {
  email: string
  code: string
}
```

```ts
// modules/auth/dtos/credentials.schema.ts
import type { z } from "zod"
import { z as zod } from "zod"
import type { Credentials } from "../types/auth.types.ts"

export const credentialsSchema = zod
  .object({
    email: zod.email(),
    password: zod.string().min(6),
  }) satisfies z.ZodType<Credentials>
```

```ts
// modules/auth/dtos/registration.schema.ts
export const signupEmailSchema = credentialsSchema.pick({ email: true }) satisfies z.ZodType<SignupEmailBody>

export const signupCodeSchema = signupEmailSchema.extend({
  code: zod.string().regex(/^\d{8}$/),
}) satisfies z.ZodType<VerifySignupCodeBody>
```

关键决策：

- 用 `satisfies z.ZodType<T>`，不用 `: z.ZodType<T>` 注解。注解会把变量静态类型擦成 `ZodType`，导致 `pick()` / `extend()` 不可用；`satisfies` 只做编译期兼容检查，保留 `ZodObject`。
- 显式类型与 schema 各写一次，由 `satisfies` 保证字段一致。代价是新增字段要改两处，收益是类型有明确名字和归属，不依赖 `infer`。
- 共享响应仍用 `z.ZodType<AuthSession>` 锁定 `@workspace/types`；`authUserSchema` 同样用 `satisfies z.ZodType<AuthUser>`。
- 错误契约在 `common/exceptions/` 显式定义 `FieldError`、`PublicError`、`HttpErrorBody`，`httpErrorSchema` 用 `satisfies z.ZodType<HttpErrorBody>`。

### 5. 不引入 `entities/`、`repositories/`、`database/`

BFF 没有业务数据库，会话存在进程内 `Map`。因此：

- Supabase 客户端工厂与内存会话表放 `providers/`，不叫 `repositories/`，避免误导成数据库访问。
- 未来接 backend 的 HTTP / gRPC 客户端放 `src/clients/`，由模块按需注入。
- 只有真正出现数据库访问时才引入 `repositories/`，并且应优先评估放到 `apps/backend`。

### 6. 依赖方向与模块导出

```text
main/bootstrap → app.module → modules/*
modules/* → common/ → config/
modules/* → clients/ → config/
modules/* → config/

common/   ✗ import modules/
clients/  ✗ import modules/
config/   ✗ import modules/
```

- 全局守卫、过滤器、拦截器仍只在 `app.module.ts` 注册。
- `AuthModule` 只导出 `SessionStore`（`AppModule` 注册全局 `SessionGuard` 时需要）；`AuthService` 保持模块内部。
- `common/` 不 import `modules/`，保持通用边界。

## Risks / Trade-offs

| Risk | Mitigation |
| --- | --- |
| 移动文件后相对 import 断裂 | ESM `.ts` 后缀规则不变；`check-types` 全量暴露遗漏；测试路径同步更新 |
| `SessionService` 抽取改变续期行为 | 逻辑原样迁移，不改判断条件；保留并扩展 `session-store.spec.ts`、`auth.http.spec.ts` 的并发续期、迟到查询、退出场景 |
| `satisfies` 与派生 schema 冲突 | 只用 `satisfies`，不用类型注解；`pick` / `extend` 的派生链在编译期验证 |
| 显式类型与 schema 漂移 | `satisfies z.ZodType<T>` 在编译期检查；`openapi.spec.ts` 继续断言文档字段 |
| OpenAPI 快照变化 | 不修改装饰器语义与 schema 字段；`auth.http.spec.ts` 对比 `/docs-json` 与 `openapi.json`，有差异即失败 |
| 目录变多、出现空目录 | 预留目录只记录在文档，不创建空目录；第一个真实文件出现时再建 |
| 文档路径过期 | 同步 `apps/bff/README.md`、`apps/bff/CLAUDE.md`、`doc/architecture/bff.md` 与 `openspec/config.yaml` 的分层口径 |

## Migration Plan

1. `git mv` 把 `src/http/` 的文件移到 `common/{decorators,exceptions,filters,middleware}/`，按角色重命名。
2. 移动 `modules/auth` 与 `modules/health` 的文件到 `controllers/`、`services/`、`dtos/`、`mappers/`、`providers/`、`types/`，同步 `__tests__/` 的 import。
3. 新增 `services/session.service.ts`，迁移 controller 中的会话编排；controller 改为调用 `AuthService` / `SessionService`。
4. 把 `src/types/auth.types.ts` 迁入 `modules/auth/types/`，补齐请求 DTO 类型；把 `schemas/` 改为 `dtos/`，加上 `satisfies z.ZodType<T>`，移除 `z.infer`。
5. 重命名 `config/http.ts` → `config/headers.ts`，更新所有引用。
6. 更新 `auth.module.ts` 的 providers / exports；确认全局组件仍只在 `app.module.ts` 注册。
7. 同步包 README / CLAUDE、`doc/architecture/bff.md` 与 `openspec/config.yaml`。
8. 运行 `pnpm --filter bff check-types`、`test`、`lint`、`format`；确认 `openapi.json` 无变化。若快照有差异，先核对是否属于本次重构引入的契约变化，再决定是否重新导出。

回滚策略：本次不涉及数据迁移和外部契约，直接 revert 该提交即可恢复原目录结构。

## Open Questions

无。预留目录是否创建、`SessionService` 的命名与职责已在上面确定；其余问题可在实现时按现有测试反馈调整，不需要再改本设计。
