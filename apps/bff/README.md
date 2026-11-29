# apps/bff

独立 BFF 骨架：NestJS 12 + ESM，默认监听 4000（`BFF_PORT` 可覆盖）。

## 职责

- 面向前端聚合后端接口，承担会话、SSE 进度与响应裁剪。
- 认证侧持有 Supabase 会话：BFF 是唯一调用 Supabase Auth 的进程，Supabase token 留在进程内，渲染进程只拿不透明会话 id（HTTP 端点由后续变更实现）。
- 不承载领域规则；接口契约、用例、比对等逻辑属于 `apps/backend`。
- 当前对外只有 `GET /health`，返回 `{"status":"ok","service":"bff"}`。

## 运行

在仓库根目录执行：

```bash
pnpm dev -- --filter=bff    # 仓库根执行；加载 .env 后经 Turbo 只启动 BFF（4000）
pnpm --filter bff build      # nest build，输出 dist/
pnpm --filter bff start      # nest start（环境变量需由调用方注入）
pnpm --filter bff start:prod # node dist/main（环境变量需由调用方注入）
pnpm --filter bff lint       # oxlint .，根配置
pnpm --filter bff format     # oxfmt --check .，根配置
```

端口由 `src/config/config.ts` 的 `loadConfig()` 解析 `BFF_PORT`，未设置时用 4000；启动时经 `BFF_CONFIG` 注入后监听。根 `pnpm dev` 会通过 Turbo 传入该变量。

## 目录

```text
apps/bff/
+-- src/
|   +-- main.ts                  # NestFactory；从容器取 BFF_CONFIG 后监听
|   +-- app.module.ts            # 根装配：ConfigModule + HealthModule + AuthModule
|   +-- config/                  # 基础设施层
|   |   +-- config.ts            # schema、loadConfig、BFF_CONFIG token
|   |   +-- config.module.ts     # @Global()，提供 BFF_CONFIG
|   +-- types/                   # 跨模块共享的领域类型
|   |   +-- auth.types.ts        # AuthTokens、StoredSession、CreateSessionInput
|   +-- modules/                 # 功能模块
|       +-- health/
|       |   +-- health.controller.ts  # GET /health
|       |   +-- health.module.ts
|       +-- auth/
|           +-- auth.module.ts        # 注册 Supabase 客户端、会话存储、认证服务
|           +-- auth.service.ts       # 登录 / 刷新 / 登出的领域方法
|           +-- session-store.ts      # 进程内会话表
|           +-- supabase-client.ts    # 无状态 Supabase 客户端工厂
+-- nest-cli.json        # sourceRoot: src，deleteOutDir
+-- tsconfig.json        # nodenext + types: ["node"]
```

## 依赖与边界

- 依赖走 `pnpm-workspace.yaml` 的 `backend` catalog；`typescript`、`@types/node` 走 `tooling`。
- `@supabase/supabase-js` 只用于 Supabase Auth；不装 `@supabase/ssr`、不装 ORM、不连 Postgres。
- 全仓库只有 `apps/backend` 连数据库；BFF 不带 MikroORM / pg，也不读写业务表。
- 与 backend 之间用 HTTP 调用，不直接 import backend 的源码。
- 当前没有 HTTP 认证端点、CORS 与 SSE；认证服务与会话存储已就位，测试与 lint / format 已接入。

## 相关文档

- 包级 AI 规则：[CLAUDE.md](CLAUDE.md)
- 跨工具入口：[AGENTS.md](AGENTS.md)
- 项目总览：[../../README.md](../../README.md)
- 本地服务：[../backend/README.md](../backend/README.md)
