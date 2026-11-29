# CLAUDE.md

本文件是 `apps/bff` 的包级规则。项目级规则见 [../../CLAUDE.md](../../CLAUDE.md)。

## 本包职责

独立 BFF：会话、SSE 进度、接口聚合。领域逻辑在 `apps/backend`，本包不复制。认证侧由 BFF 持有 Supabase 会话：token 只存进程内，渲染进程只拿不透明会话 id。

## 命令与端口

```bash
pnpm dev -- --filter=bff  # 仓库根执行；加载 .env 后经 Turbo 只启动 BFF（4000）
pnpm --filter bff build
pnpm --filter bff test    # vitest run --coverage，行覆盖率 ≥ 95%
pnpm --filter bff test:watch
pnpm --filter bff lint    # oxlint .，根配置
pnpm --filter bff format  # oxfmt --check .，根配置
pnpm --filter bff start:prod
```

环境变量只在根 `package.json` 的脚本里加载；`pnpm --filter bff dev` 会绕过这一步并因缺少 `SUPABASE_URL` 等变量启动失败。直接跑 `start` / `start:prod` 时也要由调用方注入环境变量。

端口读 `process.env.BFF_PORT ?? 4000`；不要硬编码到 3000 或 5000。根 `.env` / `.env.development` 里的 `BFF_PORT` 必须在 `turbo.json` 的 `dev.env` 声明后才会传入。

## 目录与入口

- 启动：`src/main.ts`；根模块：`src/app.module.ts`；现有路由：`src/modules/health/health.controller.ts`（`GET /health`）。
- 环境变量：`src/config/config.ts` 定义 `bffEnvSchema`、`loadConfig()` 与 `BFF_CONFIG` token，测试在 `src/config/config.spec.ts`；`src/config/config.module.ts` 以 `@Global()` 提供配置，端口经 `BFF_CONFIG` 取得。
- `GET /health` 的返回形状来自 `@workspace/types` 的 `HealthResponse`，只做 `import type` 标注；入参 DTO 与校验规则留在本包。
- 单元测试：`src/**/*.spec.ts`，与源码同目录；e2e 后续放 `test/**/*.e2e-spec.ts`。
- 功能模块统一放 `src/modules/<module>/`（`modules/health/`、`modules/auth/` 即此形态），并在 `AppModule` 的 `imports` 注册；`AppModule` 只做装配，不直接挂 controller。
- 前端可见的公开形状（`AuthUser`、`AuthSession`）放 `@workspace/types`；带 Supabase token 的 `AuthTokens` / `StoredSession` 留在 `src/types/auth.types.ts`，不进共享包。模块目录内不散落 `interface`。
- 认证：`src/modules/auth/supabase-client.ts` 提供无状态客户端，`session-store.ts` 存内存会话，`auth.service.ts` 提供登录 / 刷新 / 登出领域方法；HTTP 端点与守卫尚未实现。

## 本包约束

- ESM：`"type": "module"`，所有相对 import 必须带 `.js` 后缀（`./app.module.js`）。
- `tsconfig.json` 使用 `module: nodenext`、`types: ["node"]`；不要把 `vitest/globals` 加回来，`nest build` 会因缺类型失败。
- 测试配置继承 `@workspace/vitest-config/base`；`include` 只认 `src/**/*.spec.ts`。
- 覆盖率只卡行覆盖率 95%（`coverage.thresholds.lines`）；`src/main.ts` 已在 `coverage.exclude` 中排除。
- `nest build` 会先删 `dist/`（`deleteOutDir`）；`tsconfig.build.json` 的 `**/*spec.ts` 保证测试不进 dist。
- BFF 只做聚合与会话：不要把用例生成、比对、知识沉淀写进本包。
- **不连数据库、不带 ORM**：全仓库只有 `apps/backend` 连 Postgres；BFF 不装 MikroORM / pg，不读写业务表。会话存进程内 `Map`，重启即失效，这是当前约定。
- Supabase 依赖只有 `@supabase/supabase-js`（Auth 用）；不装 `@supabase/ssr`，认证不走 cookie。
- `@workspace/config` 是运行时依赖，放在 `dependencies`；环境变量统一经 `ConfigModule` 提供的 `BFF_CONFIG` 读取，`loadConfig()` 只在 `config.module.ts` 调用一次，不要在 `main.ts` 或业务代码里直接读 `process.env`。非法配置会在启动阶段抛 `EnvError` 并中止，这是预期行为。
- 跨应用共享类型只从 `@workspace/types` 用 `import type` 引用；controller 入参 DTO、`class-validator` 规则与装饰器类一律留在本包，不进共享包。
- 调 backend 用 HTTP，不直接 import `apps/backend` 的源码。
- 当前没有 HTTP 认证端点、CORS 与 SSE；认证服务、会话存储与配置注入已就位，只有 `health` 冒烟用例。新增端点时先走 OpenSpec 提案。
- Lint / format 用根 `.oxlintrc.json` / `.oxfmtrc.json`，本包只提供 `lint` / `format` 脚本；Nest 源文件已统一为双引号、无分号。

## 改动前读什么

- 端口与全局命令：[../../README.md](../../README.md)
- 后端边界：[../backend/CLAUDE.md](../backend/CLAUDE.md)
- 文档同步：[../../.claude/rules/doc-sync.md](../../.claude/rules/doc-sync.md)
- 注释规则：[../../.claude/rules/code-comments.md](../../.claude/rules/code-comments.md)

## 验证

- `pnpm --filter bff build` 退出码 0。
- `pnpm --filter bff test` 用例通过，行覆盖率 ≥ 95%。
- `pnpm --filter bff dev` 后 `curl http://localhost:4000/health` 返回 `{"status":"ok","service":"bff"}`。
