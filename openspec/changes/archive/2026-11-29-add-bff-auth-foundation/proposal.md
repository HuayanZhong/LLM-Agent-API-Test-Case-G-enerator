# Proposal

## Why

BFF 目前只有 `GET /health`，既没有认证客户端，也没有会话存储和可注入的配置入口。后续的登录、注册、验证码、SSE 进度与接口聚合都要建立在“BFF 持有 Supabase 会话”这一结构上；如果先写端点再补结构，模块边界、配置来源和测试替身都会返工。本变更先把依赖、配置与模块骨架定下来，端点行为留给下一个变更。

## What Changes

- 按 Nest 领域模块惯例重排 `apps/bff/src/`：`src/config.ts` 移入 `src/config/`，`app.controller.*` 改为 `src/modules/health/health.controller.*` 并新增 `health.module.ts`，`AppController` 改名 `HealthController`；功能模块统一放 `src/modules/`，跨模块类型放 `src/types/`；`GET /health` 的路径、响应体与状态码保持不变。
- 新增运行时依赖 `@supabase/supabase-js`（版本进 `pnpm-workspace.yaml` 的 `backend` catalog，`apps/bff` 用 `catalog:backend` 引用），用于 BFF 侧调用 Supabase Auth。
- BFF 环境变量新增四项：
  - `SUPABASE_URL`（绝对 URL，必填）
  - `SUPABASE_PUBLISHABLE_KEY`（非空字符串，必填）
  - `BFF_INTERNAL_TOKEN`（非空字符串，最少 32 字符，必填）
  - `BACKEND_URL`（绝对 URL，默认 `http://127.0.0.1:5000`）
- 新增 `apps/bff/src/modules/auth/` 模块骨架：
  - `supabase-client.ts`：创建 `persistSession: false` 的 Supabase 客户端工厂
  - `session-store.ts`：内存会话表，生成 256-bit 会话 id，支持创建 / 查询 / 删除 / 空闲过期
  - `auth.service.ts`：登录、刷新、登出的领域方法（不暴露 HTTP）
  - `auth.module.ts`：注册上述 provider，并由 `AppModule` 导入
- 配置改为通过 Nest provider 注入：新增 `ConfigModule`（`@Global()`）提供 `BFF_CONFIG`，`main.ts` 从容器取端口，不再各自调用 `loadConfig()`。
- 同步 `.env.example`、`turbo.json` 对应任务的 `env`，以及 BFF 包级文档。
- `packages/types` 新增前端可见的认证公开形状：`AuthUser`、`AuthSession`（`api/auth.ts`）。带 Supabase token 的 `AuthTokens` / `StoredSession` 仍留在 `apps/bff/src/types/auth.types.ts`。
- **不安装** `class-validator` / `class-transformer`：本变更没有 controller，装了会被 `knip` 判为未使用；随端点变更一起落地。
- **不新增** HTTP 端点、不连数据库、不装 ORM、不接 backend、不接前端。

## Capabilities

### New Capabilities

无。本变更只调整模块结构与配置来源，不改变任何对外可观察行为；认证端点、会话校验与限流的行为规格由后续的端点变更定义。

### Modified Capabilities

无。`shared-config` 已覆盖“应用各自持有 schema、非法值中止启动”的语义，新增变量不改变该能力的规格。

## Impact

- 代码：`apps/bff/src/`（目录重排：`config/`、`types/`、`modules/{health,auth}/`；调整 `main.ts` / `app.module.ts` 与对应测试）
- 依赖：`pnpm-workspace.yaml`（`backend` catalog）、`apps/bff/package.json`
- 配置：根 `.env.example`、`turbo.json` 的 `dev` / `test` / `build` 任务 `env`
- 文档：`apps/bff/README.md`、`apps/bff/CLAUDE.md`、`apps/bff/AGENTS.md`、根 `README.md` / `CLAUDE.md` / `AGENTS.md` 与 `openspec/config.yaml` 的当前状态描述
- 不涉及：frontend、desktop、backend、数据库、Supabase 远端表结构
