# apps/backend

本地领域服务骨架：NestJS 12 + ESM，默认监听 5000（`BACKEND_PORT` 可覆盖）。

## 职责

- 承载接口 / 契约 / 用例 / 比对 / 知识 / 报告等业务能力（后续实现）。
- 面向 BFF 提供内部服务，不直接面向浏览器。当前 BFF 尚未调用本服务。
- 当前提供 `GET /health`、`GET /docs` 与 `GET /docs-json`；用例生成等业务尚未接入。

## 运行

在仓库根目录执行：

```bash
pnpm --filter backend dev        # nest start --watch，5000
pnpm --filter backend build      # nest build，输出 dist/
pnpm --filter backend start      # nest start
pnpm --filter backend start:prod # node dist/main
pnpm --filter backend lint       # oxlint .，根配置
pnpm --filter backend format     # oxfmt --check .，根配置
```

端口读 `BACKEND_PORT`，未设置时用 5000；服务只监听 `127.0.0.1`，不对局域网暴露。根 `pnpm dev` 会通过 Turbo 传入该变量。启动时启用关闭钩子，收到 `SIGTERM` / `SIGINT` 后先排空在途请求再退出；日志在终端保持彩色文本，重定向时输出 JSON 行。

## 目录

```text
apps/backend/
+-- src/
|   +-- main.ts          # NestFactory（TTY 彩色 / 管道 JSON 日志、enableShutdownHooks）；listen(BACKEND_PORT, 127.0.0.1)
|   +-- bootstrap.ts     # 生产与测试共用的 HTTP 装配
|   +-- app.module.ts    # 根模块，只做装配
|   +-- config/          # env schema、请求头常量与 OpenAPI 文档
|   +-- common/          # middleware / filters / exceptions
|   +-- __tests__/       # HTTP 测试装配 helper 与边界测试
|   +-- modules/
|   |   +-- health/      # GET /health（controllers/、dtos/、__tests__/）
|   |   +-- generation/  # 生成模块占位
+-- nest-cli.json        # sourceRoot: src，deleteOutDir
+-- tsconfig.json        # nodenext + types: ["node"]
```

## HTTP 边界

- 每个响应带 `X-Request-Id`：调用方传入非空值时原样复用，否则生成 UUID。
- 访问日志记录同一请求 ID、方法、路由、状态码与耗时；不记录请求体。
- 错误响应统一为 `{ statusCode, code, message, requestId }`；校验失败额外带 `fields`。
- 声明 `@Body({ schema })` 的路由由全局 `StandardSchemaValidationPipe` 校验。

## API 文档

- `GET /docs`：Swagger UI。
- `GET /docs-json`：OpenAPI 3 文档，先覆盖 `GET /health`。

## 依赖与边界

- 依赖走 `pnpm-workspace.yaml` 的 `backend` catalog；`typescript`、`@types/node` 走 `tooling`。
- 不直接 import `apps/bff` 或前端源码。当前服务提供 HTTP 入口，后续跨进程调用按对应变更约定的契约接入。
- 当前没有数据库、Agent；测试与 lint / format 已接入。

## 相关文档

- 包级 AI 规则：[AGENTS.md](AGENTS.md)
- 跨工具入口：[根 AGENTS.md](../../AGENTS.md)
- 项目总览：[../../README.md](../../README.md)
- BFF：[../bff/README.md](../bff/README.md)
