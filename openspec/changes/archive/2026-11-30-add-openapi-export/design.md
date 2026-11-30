# Design

## Context

见 `proposal.md` 的 Why。文档已经在 `SwaggerModule.createDocument(app, openApiConfig)` 处生成，`apps/bff/src/config/__tests__/openapi.spec.ts` 也用它做断言。本变更把同一份结果落盘，不引入第二套文档来源。

## Goals / Non-Goals

**Goals:**

- 一条命令重新生成 `apps/bff/openapi.json`，结果与 `/docs-json` 同源。
- 导出过程不依赖真实 Supabase 凭据，不监听端口。
- 版本号只有 `package.json` 一个来源。

**Non-Goals:**

- 不做 YAML 输出（JSON 少一个直接依赖）。
- 不接 CI 差异校验。
- 不改 `/docs` 的运行时版本展示（仍用 `openapi.ts` 的常量；导出文件用 package.json 覆盖）。

## Decisions

### D1 脚本放 `src/scripts/`，由 `nest build` 编译后执行

Nest 的装饰器元数据依赖 `emitDecoratorMetadata`，直接让 Node 跑 `.ts`（类型剥离）会丢掉 `design:paramtypes`，DI 解析失败。因此脚本必须走编译产物：

```json
"openapi:export": "nest build && node dist/scripts/export-openapi.js"
```

`tsconfig.build.json` 的 include 是 `src`，脚本自然进入 `dist/scripts/`；`**/*spec.ts` 排除不影响它。

替代方案：用 `tsx`/`ts-node` 直接跑源码 → 多一个开发依赖，且仍要处理装饰器元数据，否决。

### D2 缺失 env 时填占位值

导出只需要模块装配，不调用 Supabase。脚本在创建应用前补默认值：

```ts
process.env.SUPABASE_URL ??= "https://example.supabase.co"
process.env.SUPABASE_PUBLISHABLE_KEY ??= "sb_publishable_export"
process.env.BFF_INTERNAL_TOKEN ??= "x".repeat(32)
```

只在缺失时填充，已有真实值不受影响；这样 `pnpm --filter bff openapi:export` 不要求先配 `.env`。

### D3 输出路径与版本

```ts
const output = resolve(import.meta.dirname, "../../openapi.json")
const pkg = JSON.parse(await readFile(resolve(import.meta.dirname, "../../package.json"), "utf8"))
document.info.version = pkg.version
```

`import.meta.dirname` 在 `dist/scripts/` 与 `src/scripts/` 下都指向 `apps/bff/` 的两级父目录，编译前后路径一致。

### D4 提交生成物

`openapi.json` 进 git，Apifox 才能从仓库读到。它是生成物，但作为对外契约的一部分提交；`openapi:export` 可随时重建。是否加 `openapi:check` 留给后续决定。

### D5 覆盖率与死代码

- `vitest.config.ts` 的 `coverage.exclude` 增加 `src/scripts/**`，脚本没有单测，不能拉低 95% 门槛。
- `knip` 可能把脚本判为未引用文件；若出现，在 `knip.jsonc` 的 `workspaces` 里把 `apps/bff` 的 `entry` 显式列为 `src/main.ts` 与 `src/scripts/export-openapi.ts`。

## Risks / Trade-offs

- [生成物与代码漂移] → README/CLAUDE 写明“改端点后重新导出”；后续可加 `openapi:check` 进 CI。
- [脚本被误认为可生产运行] → 只在 `package.json` 脚本里引用，不导出任何函数；文件头注释说明用途。
- [占位 env 掩盖真实配置错误] → 只在缺失时填充，且导出不发起网络请求，不影响运行时启动校验。

## Migration Plan

1. 加 `addServer` 与导出脚本。
2. 加 `openapi:export` 脚本与覆盖率排除。
3. 执行导出，检查 JSON 包含四个路径与 security scheme。
4. 跑测试 / 构建 / lint / format / knip / sherif。
5. 同步文档，归档变更。
6. 回滚：删除脚本与 `openapi.json` 即可，无运行时依赖。

## Open Questions

无。
