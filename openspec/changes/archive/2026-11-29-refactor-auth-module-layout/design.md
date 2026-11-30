# Design

## Context

见 `proposal.md` 的 Why。当前 `modules/auth/` 的 15 个文件全部平铺，其中包括 `auth.schema.ts` 与 7 个 `*.spec.ts`。行为已经由归档变更 `add-bff-auth-endpoints` 的规格覆盖，本变更只重排文件位置。

## Goals / Non-Goals

**Goals:**

- 让模块根只保留装配与主链路文件，附属件按职责成组。
- 测试与源码分离，但仍然落在 `src/**/*.spec.ts` 的匹配范围内。
- 所有 import、测试与文档路径在同一个改动内同步，跑完测试与类型检查。

**Non-Goals:**

- 不改任何函数签名、错误码、CORS 白名单、会话语义。
- 不引入 `dto/`（没有 DTO class）、不引入 `entities/`（不连库）。
- 不改 `packages/types` 或 OpenSpec 规格。

## Decisions

### D1 模块根保留四个文件

```text
auth.module.ts          装配
auth.controller.ts      传输层
auth.service.ts         领域方法
auth-error.mapper.ts    错误翻译（纯函数）
```

理由：前三个是 Nest 模块的固定骨架；mapper 是 controller 的直接协作者，且只有 1 个文件，单独建 `errors/` 只是把一层换成另一层。等错误映射出现第二份（例如注册 / OTP 的错误码表）再拆。

### D2 附属件分三组

```text
schemas/login.schema.ts         输入契约（Zod schema + 推导类型）
guards/session.guard.ts         请求认证（guard + @Session()）
infrastructure/
  session-store.ts              进程内会话表
  supabase-client.ts            外部适配器
```

- `schemas/` 而不是 `dto/`：本模块没有 DTO class，`dto/` 会承诺一个不存在的产物；`nestjs-zod` 的 `dto/` 是因为它用 `createZodDto` 真的产出了类。注册 / OTP 进来后 `schemas/` 会长出 `register.schema.ts` 等文件，命名仍然成立。
- `auth.schema.ts` 改名 `login.schema.ts`：目录已经是 `schemas/`，文件名只说明具体 schema，不再重复 "auth"。
- `infrastructure/` 放两个与外部打交道的具体实现：内存会话表与 Supabase 客户端；`auth.service.ts` 通过依赖注入使用它们，方向是 domain → infrastructure，不反向。
- 守卫保留在模块内：它只保护 auth 端点。等第二个模块也需要会话校验时，再上移到 `src/common/guards/`，符合官方 sample 的 `common/` 用法。

### D3 测试集中到 `modules/auth/__tests__/`

```text
__tests__/
  auth.module.spec.ts
  auth.controller.spec.ts
  auth.service.spec.ts
  auth-error.mapper.spec.ts
  login.schema.spec.ts
  session.guard.spec.ts
  session-store.spec.ts
  supabase-client.spec.ts
```

- Vitest 的 `include: ["src/**/*.spec.ts"]` 仍然匹配子目录，无需改配置。
- `coverageConfigDefaults.exclude` 默认排除 `*.spec.ts`，覆盖率分母不变。
- `tsconfig.build.json` 的 `**/*spec.ts` 排除仍然生效，测试不进 dist。
- spec 与被测源码的 import 从 `./x.js` 变成 `../../<group>/x.js`；`auth.module.spec.ts` 等模块根测试用 `../auth.module.js`。

替代方案：spec 与源码同目录（Nest 常见做法）。用户明确要求测试集中，因此采用 `__tests__/`；代价是 spec 的相对路径变长，收益是源码目录只放实现。

### D4 不产生行为差异

移动不改文件内容；只改 import 字符串。验证以“移动前已有的 64 个用例全部通过”为准，不新增用例。

## Risks / Trade-offs

- [相对 import 漏改导致运行时找不到模块] → `pnpm --filter bff test` + `pnpm --filter bff build` + `pnpm check-types` 三条都会暴露；spec 覆盖所有源码，漏一处即失败。
- [`__tests__/` 与仓库其他包的约定不一致] → 仅限 BFF 的 auth 模块；Vitest 匹配规则不变，不影响其他包。若后续认为不一致，可再迁回同目录，属于同一种纯移动。
- [文档仍指向旧路径] → 本变更内同步 `apps/bff/README.md` 的目录树与 `CLAUDE.md` 的入口描述。

## Migration Plan

1. 建子目录并 `git mv` 源码与 spec（未跟踪文件用普通 `mv`）。
2. 修 import，跑 `pnpm --filter bff test`。
3. 跑 `pnpm --filter bff build` / `check-types` / `lint` / `format` / `knip` / `sherif`。
4. 同步 BFF 两份文档，`openspec validate --all`。
5. 回滚：纯移动，`git revert` 或反方向 `mv` 即可。

## Open Questions

无。
