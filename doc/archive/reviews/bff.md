# BFF 早期审查与候选方案

本页保存 `e992f66` 中的审查记录。以下目录示例、协议、API 路径和实施顺序属于当时的设想。当前边界见 [BFF 与后端的分工](../../architecture/bff.md)。

保留一个独立的 NestJS BFF，服务同一套浏览器与 Electron 页面。它拥有客户端认证、会话、HTTP 契约和面向页面的响应编排。Backend 拥有任务状态、资源权限、业务数据和生成逻辑。下一步先补齐进程产物、会话生命周期和请求边界，再用一个工作台功能验证这条分工。当前运行说明见[系统现状](../../architecture/current.md)，拆分决策见 [ADR 0001](../../architecture/decisions/0001-keep-independent-bff.md)。

## 当前审查

审查基线为 `1171a30`。保留现有的 Nest 模块装配、Zod 与 Swagger 的 schema 复用、仅在 BFF 保存 Supabase 凭证、同一会话并发续期合并、退出后拒绝迟到续期写回。这些行为已有测试支撑。

| 优先级 | 发现与影响 | 建议 |
| --- | --- | --- |
| P1 独立发布 | `pnpm --filter bff deploy --prod <临时目录>` 成功导出，随后运行 `dist/main.js` 复现 `ERR_UNSUPPORTED_NODE_MODULES_TYPE_STRIPPING`。隔离产物里的 Node 运行时依赖 `@workspace/config` 仍导出 `src/env.ts`。当前仓库内启动可用。[包导出](../../../packages/config/package.json#L11) · [BFF 启动命令](../../../apps/bff/package.json#L21) | 给现有配置包提供 ESM JavaScript 和声明文件，用真正的构建依赖串联 BFF、backend 与 OpenAPI 导出。在 CI 从仓库外的部署目录启动，验证 `/health` 与 `/docs-json`。 |
| P2 会话回收 | 空闲 24 小时的记录只在再次查询自身 ID 时删除。假时钟复现过期记录仍计入 `size`，直到查询才被回收。关闭窗口且不退出的会话可以留下凭证记录。[会话存储](../../../apps/bff/src/modules/auth/providers/session.store.ts#L17) | 保留单进程存储，补到期清理、容量上限与关闭清理。覆盖从未被再次读取的记录，明确达到容量时的行为。 |
| P2 上游故障与退出 | 续期网络故障会删除本地会话并返回 401，已用替身复现，符合当前 OpenSpec。退出先删本地会话，但还要等待没有显式截止时间的上游吊销请求。[续期与退出](../../../apps/bff/src/modules/auth/services/session.service.ts) · [上游调用](../../../apps/bff/src/modules/auth/services/auth.service.ts#L19) · [当前规格](../../../openspec/specs/bff-auth-api/spec.md#L84) | 按登录、发码、续期和吊销各自的语义定义请求时限。通过 OpenSpec 把明确撤销的 401 与暂时不可用的 503 分开，处理超时后 refresh token 可能已轮换的情况，协调前端保留凭证并提供重试。 |
| P2 鉴权与模块边界 | HTTP 路由现已默认鉴权，健康、登录、注册和退出显式声明公开策略。守卫仍将含上游凭证的会话对象挂到请求上，续期由认证 controller 编排。[守卫](../../../apps/bff/src/modules/auth/guards/session.guard.ts) | 第一条业务路由接入时向其提供经过校验的用户身份，限制应用内组件可读取的会话字段。 |
| P2 配置没有对应运行能力 | `BFF_INTERNAL_TOKEN` 在读取配置时必填，但 BFF 与 backend 都未使用它验证请求，也没有实际下游业务调用。`BFF_PORT=65536` 已复现能通过解析，监听时才失败。[BFF schema](../../../apps/bff/src/config/config.ts#L3) · [backend 入口](../../../apps/backend/src/main.ts#L5) | 按实际启用的适配器校验配置，接通时再启用内部凭证，端口在 schema 限制在 1–65535。把 HTTP URL 与未来的 gRPC target 各自建模。 |
| HTTP 契约与装配 | 生产入口和 HTTP 测试共用装配。JSON 输出通过已有 Zod schema 序列化，错误字段与前端本地化已接入。[错误 schema](../../../apps/bff/src/common/exceptions/public-http-error.exception.ts) · [HTTP 装配](../../../apps/bff/src/bootstrap.ts) | 隔离产物冒烟随独立发布修复落地。业务 API 增加后，继续核对客户端契约。 |

本次验证中，BFF 的 73 项测试、类型检查、lint、格式和构建通过，行覆盖率 99.46%，分支覆盖率 90.82%。从仓库运行编译后的入口，验证了两个来源的 CORS 预检、`/health`、未认证会话的 401，以及 `/docs-json` 与快照一致。独立产物启动失败，真实邮件和打包版 Electron 认证仍按[认证验收](../../../openspec/README.md#认证验收)的验收记录跟踪。

## 在 BFF 里怎么写一个模块

以工作台的生成任务为第一个纵切功能。将要新增的目录和文件写在下面，现有 `health` 继续作为小型模块。

```text
apps/bff/src/
  main.ts                              # 读取容器配置并监听
  bootstrap.ts                         # 生产入口和 HTTP 测试共用的应用装配
  app.module.ts                        # 装配功能模块与全局组件
  config/                              # env schema、CORS、headers、OpenAPI
  common/                              # 横切 HTTP：decorators / exceptions / filters / middleware
  clients/                             # 下游 HTTP / gRPC 客户端（接入 backend 时新增）
  modules/
    auth/
      auth.module.ts
      controllers/auth.controller.ts   # 认证 HTTP 契约
      services/
        auth.service.ts                # Supabase 上游操作
        session.service.ts             # 建立、校验、续期、退出
      dtos/                            # 请求 / 响应 Zod schema
      guards/session.guard.ts
      mappers/auth-error.mapper.ts
      providers/                       # Supabase 工厂与进程内会话存储
      types/auth.types.ts
      __tests__/
    generation/
      generation.module.ts
      controllers/generation.controller.ts # HTTP 路由、Zod 校验、状态码和 Swagger
      services/generation.service.ts       # 组织工作台所需的下游调用和响应
      dtos/generation.schema.ts            # 对外 HTTP 输入和输出
      __tests__/
```

一次请求的装配顺序：

```text
请求
  -> common/middleware/request-context.middleware.ts  # 请求 ID、访问日志
  -> config/cors.ts                                   # 来源白名单
  -> AppModule 的全局 SessionGuard                     # @PublicRoute 或 x-session-id
  -> StandardSchemaValidationPipe                      # @Body({ schema })
  -> controllers/*.controller.ts
  -> services/*.service.ts
  -> providers/ 或 clients/                            # Supabase / backend
  -> 成功：按响应 schema 序列化
  -> 失败：common/filters/http-exception.filter.ts     # 统一公开错误
```

1. Controller 将校验后的输入和请求身份交给 service，返回公开响应。HTTP 异常与流事件在接入边界映射。上游适配器识别 Supabase 和 gRPC 协议错误，service 据此决定重试、保留状态或终止。
2. Service 按页面动作组织调用，例如把任务摘要与最新状态映射成工作台视图。单个模块用到的 mapper、类型和协议适配器跟着该模块。出现第二个真实调用方，再提取应用内的共享 provider。Nest 模块只导出其他模块实际需要的能力。[NestJS Modules](https://docs.nestjs.com/modules)
3. Backend 的对应模块按业务组织。传输入口校验服务身份，应用用例校验用户对目标项目与任务的权限，调用领域规则、任务持久化和生成逻辑。服务间身份与用户身份分开，用户身份由 BFF 从有效会话解析。数据库和模型客户端在 backend 侧注入。

### Workspace 包怎么建

| 内容 | 放在哪里 | 需要的工程配置 |
| --- | --- | --- |
| BFF 的 controller、会话、路由级 schema 和客户端编排 | `apps/bff` 的 Nest 模块 | 继续使用本包的 `nest-cli.json`、NodeNext profile、Zod 和 Vitest。用 Nest `imports` / `exports` 表达模块依赖。 |
| 被前端消费的 HTTP 形状 | 当前的 `@workspace/types` 和 BFF OpenAPI | `@workspace/types` 继续只导出 TypeScript 类型，前端和 BFF 使用 `import type`。在兼容性检查里独立检查 HTTP 字段、错误码与状态码。 |
| Config 等被 Node 直接加载的公共运行时代码 | 现有 `@workspace/config` | 私有 ESM 包，显式导出构建后的 `.js` 与 `.d.ts`。声明 `files`、运行时依赖和 build 脚本，用 Turbo `^build` 保证顺序。核对从干净工作区单独执行类型检查、测试、`openapi:export` 和版本流程时，依赖的构建产物均已就绪。[Node TypeScript](https://nodejs.org/api/typescript.html#type-stripping-in-dependencies) · [pnpm deploy](https://pnpm.io/cli/deploy) |
| BFF 与 backend 共同消费的 protobuf 合约 | 第一条 RPC 落地时建立 `packages/backend-contracts` | 这个包以 `.proto` 为契约源，提供明确导出、构建后的生成代码或部署需要的 proto 资产。只依赖协议和生成器所需的运行时。按仓库约定加入 catalog、Changesets 固定组、包文档和 CI，基于主分支检查 proto 兼容性。[Buf breaking](https://buf.build/docs/breaking/) |

共用代码有两个真实消费者或独立交付边界时，再评估拆 workspace 包。应用内部用 Nest 模块的公开导出和现有 lint 检查约束依赖，补一条跨 app 导入的回归检查。

## 第一条 gRPC 与 SSE 纵切

前端发 HTTP，BFF 发起 gRPC。Backend 实现服务端流，将状态事件送回 BFF，由 BFF 写入 SSE。可以先完成创建与查询、验证权限和失败语义，再接实时进度。

```mermaid
flowchart LR
  ui["浏览器 / Electron"] -->|"HTTP 创建、查询与订阅"| bff["BFF 接入与会话"]
  bff -->|"Unary / 服务端流订阅"| backend["Backend 任务服务"]
  backend -->|"状态事件"| bff
  bff -->|"SSE 进度"| ui
```

- **创建与查询。** `POST /generation-jobs` 返回 202 和任务 ID，`GET /generation-jobs/:id` 读取 backend 保存的任务状态。首次调用可先用本地受控替身验证。需要让用户重试创建时，由 backend 根据用户范围和幂等键保证同一次操作只创建一个任务。读取与订阅都要校验资源归属。
- **进度传输。** `GET /generation-jobs/:id/events` 先确认会话和资源权限，再开始传输。原生 `EventSource` 无法附带当前的 `x-session-id`，现有部署建议先用支持请求头和取消的 Fetch SSE。客户端断开、会话注销或到期时释放对应 gRPC 订阅，后台任务独立继续。重新连接可先读取任务快照，再凭事件游标恢复增量，有缺口则用任务快照对齐。任务取消如需支持，由单独业务操作处理。[HTML SSE 规范](https://html.spec.whatwg.org/multipage/server-sent-events.html) · [gRPC Cancellation](https://grpc.io/docs/guides/cancellation/)
- **失败处理。** 每个 unary RPC 设置 deadline，上游调用受总预算约束。流单独定义建连时限、空闲心跳、连接上限和慢订阅者处理。流打开前返回 HTTP 错误，打开后的终止用稳定事件或断流后的查询恢复。对界面开放的 `code` 由 BFF 定义，日志保留请求 ID、操作名、耗时和失败分类。保留业务状态、权限和协议错误各自的语义。[gRPC Deadlines](https://grpc.io/docs/guides/deadlines/) · [RFC 9457](https://www.rfc-editor.org/rfc/rfc9457)

## 配置、部署与 CI

| 范围 | 当前约定 | 启用下一阶段时补齐 |
| --- | --- | --- |
| 运行配置 | 根 `.env.example` 声明变量，应用 schema 校验，Turbo 只传任务声明的变量。 | 将监听、认证上游和业务 RPC 分为配置域。校验值域与 HTTP/HTTPS 协议，配置 RPC target、TLS 和调用时限。按使用任务向 Turbo 转发变量。保留编译不需要凭证的能力，测试使用固定夹具。 |
| 本地与远程 | 桌面和浏览器共用本机 BFF，CORS 精确允许开发页与应用协议。 | 先打通独立部署包。出现远程部署需求时再定义监听地址、HTTPS、允许来源、代理信任边界和 Swagger 开放策略，并补登录／发码限流。Electron 到 BFF 的生产来源继续纳入回归。 |
| 健康与观测 | `/health` 表示 BFF 进程存活。访问日志可用响应的请求 ID 查找。 | 出现部署编排后，独立描述就绪状态和关键依赖。为下游调用和 SSE 增加耗时、错误率与活跃流指标。跨进程链路稳定后接 OpenTelemetry trace。[OpenTelemetry Node.js](https://opentelemetry.io/docs/languages/js/getting-started/nodejs/) |
| 关闭与状态 | in-memory 会话随单进程退出而失效。 | 注册 Nest shutdown hooks，停止接收新流，限时关闭订阅与连接，清理会话定时器。出现多副本或跨重启保持会话的需求后，再设计共享存储、原子续期、撤销一致性与凭证保护。[NestJS Lifecycle events](https://docs.nestjs.com/fundamentals/lifecycle-events) · [Supabase Sessions](https://supabase.com/docs/guides/auth/sessions) |
| 自动化验证 | 现有工程检查、单元与 HTTP 测试、OpenAPI 快照测试。 | 复用现有 workflows。在 build 加仓库外启动，在 test 加生产装配集成、暂时故障和认证失败、会话并发与到期、流中断恢复、身份越权拒绝。在引入 proto 的 PR 将生成与兼容检查放进 CI。 |

## NestJS 项目怎么建立

用仓库已安装的 Nest CLI 12 在临时目录生成了一个 ESM 应用，核对了实际产出的文件。模板包含 `package.json`、`nest-cli.json`、`tsconfig.json`、`tsconfig.build.json`、`src/main.ts`、根模块以及 `test/app.e2e-spec.ts`。默认构建输出 `dist/main.js`，Vitest 有独立的端到端测试配置。[NestJS 建项目指南](https://docs.nestjs.com/first-steps) · [官方 starter 的 package.json](https://github.com/nestjs/typescript-starter/blob/master/package.json) · [端到端测试配置](https://github.com/nestjs/typescript-starter/blob/master/vitest.config.e2e.ts)

| 仓库 | 实际做法 | 可借鉴到本项目 |
| --- | --- | --- |
| Novu | pnpm 和 Nx 管理整个仓库。Nest API 在 `apps/api`，有自己的依赖声明、Nest 配置、启动脚本和 Dockerfile。入口读取环境后调用 `bootstrap`，根模块组装认证、健康、工作流等功能。容器先构建，再收集 API 的生产依赖与编译产物。 | 保留 BFF 和 backend 各自的包边界。启动装配可由入口和集成测试复用。构建与运行通过独立目录的冒烟测试串起来。[API 包配置](https://github.com/novuhq/novu/blob/next/apps/api/package.json) · [启动装配](https://github.com/novuhq/novu/blob/next/apps/api/src/bootstrap.ts) · [根模块](https://github.com/novuhq/novu/blob/next/apps/api/src/app.module.ts#L127-L177) · [镜像构建](https://github.com/novuhq/novu/blob/next/apps/api/Dockerfile#L23-L54) |
| Immich | Nest server 位于 `server/`，用标准 `nest build` 和 Vitest。包的 `files` 明确列出 `dist`、启动文件和运行时配置。镜像构建还显式编译服务消费的 workspace SDK。 | 为 BFF 及 Node 运行时包明确交付文件，并在干净环境验证共享依赖与运行资产随产物可用。[服务包配置](https://github.com/immich-app/immich/blob/main/server/package.json#L1-L28) · [镜像构建](https://github.com/immich-app/immich/blob/main/server/Dockerfile#L11-L27) |
| Vendure | `@vendure/core` 是可复用的 Nest 框架包，独立编译并声明运行入口 `dist/index.js`、类型入口 `dist/index.d.ts` 和发布文件。 | 参考入口和产物约定，把现有 `@workspace/config` 变成编译型运行时包，继续使用项目的 ESM。[Core 包配置](https://github.com/vendurehq/vendure/blob/master/packages/core/package.json#L18-L43) |

本项目采用 **pnpm workspace + Turbo + 两个 Nest 标准应用**。根目录统一管理锁文件、依赖 catalog 和任务图，两套 Nest 应用各自声明运行时依赖和生产入口。Nest CLI 的 monorepo 模式采用根依赖清单和集中项目配置，更适合由 Nest CLI 统一管理的一组应用。我们已有 Next.js、Electron 和共享包，当前布局可以直接支撑各应用独立构建。[Nest CLI 工作区模式](https://docs.nestjs.com/cli/monorepo)

## 借鉴哪些工程实践

| 来源 | 可应用到这里的做法 |
| --- | --- |
| SoundCloud BFF | 把多次调用合成为面向页面的响应，通用业务规则由共享后端拥有。这里浏览器与 Electron 使用同一界面和契约，继续共用一个 BFF。首个页面聚合以减少前端调用和独立保护领域契约作为验收标准。[SoundCloud 原作者案例](https://philcalcado.com/2015/09/18/the_back_end_for_front_end_pattern_bff.html) · [Microsoft Azure BFF 模式](https://learn.microsoft.com/en-us/azure/architecture/patterns/backends-for-frontends) |
| Spotify 发起的开源 Backstage | 主入口装配插件，插件声明自己需要的服务和对外扩展点。这里用 `AppModule` 装配功能，用 Nest provider 和模块导出声明边界。[插件文档](https://backstage.io/docs/backend-system/building-plugins-and-modules/index/) · [实际启动文件](https://github.com/backstage/backstage/blob/master/packages/backend/src/index.ts) |
| Netflix Zuul 与 Google SRE | Zuul 把路由、监控和韧性放在网关边界。Google SRE 记录了重试放大和过载传播。本项目优先实现超时、分类计数、有界并发和只在单层重试可判定幂等的操作。[Zuul 源码](https://github.com/Netflix/zuul) · [Google SRE 级联故障](https://sre.google/sre-book/addressing-cascading-failures/) |

## 建议落地顺序

1. **独立产物与认证基础。** 验收仓库外可启动、会话按期清理、认证和健康的公开策略可测试、上游挂起时能按时结束。通过 OpenSpec 更新续期失败语义，并补前端验证。
2. **第一条工作台业务调用。** 在 OpenSpec 约定创建／查询契约、服务身份与数据归属，交付前端到 backend 的一条可验收链路。引入 protobuf 包、单次调用 deadline 和可查的请求 ID。
3. **进度与异常恢复。** 以真实 Nest 和本地 gRPC 服务联测流，覆盖正常完成、上游不可用、断开重连、注销和慢订阅者。验证同一任务不会因订阅重建而被重复提交。

Redis、多实例会话、独立网关和多 BFF 的采用条件分别来自部署、状态共享、入口治理与客户端差异。当前桌面单进程阶段可以先验证前三步的独立交付、可观测性与跨进程契约。
