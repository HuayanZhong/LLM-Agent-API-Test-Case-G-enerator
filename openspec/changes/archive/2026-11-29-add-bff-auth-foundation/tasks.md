# Tasks

> 目录骨架可以用 `nest g module/controller/service --path src/modules` 生成，也可以直接手写；生成结果必须补齐 ESM 的 `.js` 后缀、Vitest 显式导入与 Oxfmt 格式（见 design.md D7）。同一组内不要混用两种方式。

## 1. 目录规范化

- [x] 1.1 新建 `src/config/`、`src/modules/health/` 与 `src/types/`：`config.ts` 移为 `config/config.ts`，`app.controller.ts` 移为 `modules/health/health.controller.ts`，`app.controller.spec.ts` 移为 `modules/health/health.controller.spec.ts`；`AppController` 改名 `HealthController`，新增 `modules/health/health.module.ts`，`AppModule` 改为导入 `HealthModule`；补齐所有相对 import 的 `.js` 后缀，确认 `pnpm --filter bff check-types` 与 `pnpm --filter bff test` 退出码 0，且 `GET /health` 路径与响应不变
- [x] 1.2 新增 `src/config/config.module.ts`（`@Global()`，`provide: BFF_CONFIG, useFactory: () => loadConfig()`，导出 `BFF_CONFIG`）与 `BFF_CONFIG` token、`BffConfig` 类型；`main.ts` 改为 `app.get(BFF_CONFIG).BFF_PORT` 监听；`modules/health/health.controller.spec.ts` 用 `overrideProvider(BFF_CONFIG)` 提供固定值；确认 `pnpm --filter bff test` 全绿、`pnpm --filter bff check-types` 退出码 0
- [x] 1.3 更新 `apps/bff/README.md`、`apps/bff/CLAUDE.md`、`apps/bff/AGENTS.md` 中引用的旧路径（`src/app.controller.ts` → `src/modules/health/health.controller.ts`、`src/config.ts` → `src/config/config.ts`），确认文档里出现的路径都存在、命令可执行
- [x] 1.4 把前端可见的 `AuthUser` / `AuthSession` 放进 `packages/types` 的 `api/auth.ts` 并层内收口；带 Supabase token 的 `AuthTokens` / `StoredSession` / `CreateSessionInput` 留在 `src/types/auth.types.ts`，模块内不再保留 `interface` 定义；确认 `pnpm check-types` 与 `pnpm --filter bff test` 退出码 0，且 `pnpm knip` 不报未使用导出

## 2. 依赖与环境变量

- [x] 2.1 在 `pnpm-workspace.yaml` 的 `backend` catalog 增加 `"@supabase/supabase-js": "^2.119.2"`，在 `apps/bff/package.json` 的 `dependencies` 增加 `"@supabase/supabase-js": "catalog:backend"`；执行 `pnpm install`，确认退出码 0 且 `pnpm --filter bff exec node -e "import('@supabase/supabase-js').then(m => console.log(typeof m.createClient))"` 输出 `function`
- [x] 2.2 在 `src/config/config.ts` 的 schema 增加 `SUPABASE_URL`（`envUrlString()`）、`SUPABASE_PUBLISHABLE_KEY`（`envString()`）、`BFF_INTERNAL_TOKEN`（`envString().min(32)`）、`BACKEND_URL`（`envUrlString().default("http://127.0.0.1:5000")`）；同步更新 `config.spec.ts` 覆盖必填缺失、非法 URL、短 token 与默认值，确认 `pnpm --filter bff test` 中 config 用例全绿
- [x] 2.3 在根 `.env.example` 增加四个变量的声明与注释，在 `turbo.json` 的 `dev` / `test` / `build` 任务 `env` 数组增加同名变量；执行 `pnpm format:root` 退出码 0，并用 `node -e` 读取 `turbo.json` 确认四个变量都出现在三个任务的 `env` 中

## 3. Auth 模块骨架

- [x] 3.1 新增 `src/modules/auth/supabase-client.ts`，导出 `createSupabaseClient(config)` 与 `SUPABASE_CLIENT` token，客户端固定 `persistSession: false` / `autoRefreshToken: false` / `detectSessionInUrl: false`；新增 `supabase-client.spec.ts` 断言三个选项与 URL/key 传递，确认 `pnpm --filter bff test` 覆盖该文件
- [x] 3.2 新增 `src/modules/auth/session-store.ts`，实现 `create` / `get` / `remove` / `size`，会话 id 用 `randomBytes(32).toString("base64url")`，`get` 刷新 `lastSeenAt` 并淘汰超过 24 小时空闲的会话；会话类型从 `src/types/auth.types.ts` 引用；新增 `session-store.spec.ts` 覆盖唯一性、命中刷新、过期淘汰与幂等删除，确认 `pnpm --filter bff test` 行覆盖率 ≥ 95%
- [x] 3.3 新增 `src/modules/auth/auth.service.ts`，提供 `signIn` / `refresh` / `signOut`：`signIn` 与 `refresh` 依赖注入的 Supabase 客户端，`signOut` 调 Auth REST `POST /auth/v1/logout`（SDK 的 `signOut` 只作用于客户端内存会话，无法按 token 吊销）；新增 `auth.service.spec.ts` 用替身客户端与 `fetch` 覆盖登录成功、凭证错误、刷新失败与登出失败四条路径，确认 `pnpm --filter bff test` 全绿
- [x] 3.4 新增 `src/modules/auth/auth.module.ts` 注册 `SUPABASE_CLIENT`、`SessionStore`、`AuthService`，并由 `AppModule` 导入；确认 `pnpm --filter bff test` 能编译整个模块、`pnpm --filter bff check-types` 退出码 0
- [x] 3.5 更新 `apps/bff/README.md` 与 `apps/bff/CLAUDE.md`：记录 `src/modules/auth/` 的模块边界、`src/types/` 的类型归属、“BFF 不连数据库、不带 ORM”的规则与新增依赖；确认其中出现的路径都存在、命令可执行

## 4. 全仓同步与验证

- [x] 4.1 更新根 `README.md`、`CLAUDE.md`、`AGENTS.md` 与 `openspec/config.yaml` 的当前状态：BFF 已具备 Supabase Auth 客户端与内存会话骨架、目录按 `config/`、`types/`、`modules/{health,auth}/` 分层、新增四个环境变量；确认文档中的变量名与 `turbo.json` / `.env.example` 一致
- [x] 4.2 执行 `pnpm --filter bff lint`、`pnpm --filter bff format`、`pnpm lint`、`pnpm format`，确认退出码均为 0
- [x] 4.3 执行 `pnpm knip` 与 `pnpm sherif`，确认无未使用依赖、无版本不一致；若 `knip` 报 `@supabase/supabase-js` 未使用，回到 3.1 检查工厂是否真正被模块引用
- [x] 4.4 执行 `pnpm --filter bff test`，确认用例全绿且 `coverage.thresholds.lines` 达到 95%；执行 `pnpm exec openspec validate --all`，确认变更通过校验

## Workflow follow-up

- 变更验收通过后再归档；归档前重跑 `openspec validate --all`。
- 认证端点、会话守卫、限流与 backend 内部调用由后续变更实现，本变更归档时不补这些内容。
