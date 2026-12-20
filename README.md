# 接口测试用例辅助生成系统

面向已交付的功能，辅助开发者生成接口测试用例、记录执行结果并复验差异，最终形成测试报告。项目由静态前端、Electron 桌面壳和两个独立 NestJS 服务组成。

当前可以体验邮箱密码登录、邮箱验证码注册、工作台会话恢复和退出。接口导入、用例生成、执行、比对和报告属于[目标架构](doc/architecture/target.md)。

## 快速开始

准备 Node.js 26.13.1 或更新版本作为启动环境，以及项目固定的 pnpm 12.30.1。安装依赖时，pnpm 会自动准备项目锁定的 Node.js 26.15.1；后续 `pnpm` 项目命令使用该版本，无须切换全局 Node。安装和联调命令都从仓库根目录执行。

1. 安装依赖。

   ```sh
   pnpm install --frozen-lockfile
   ```

2. 参照 [.env.example](.env.example)，在根目录 `.env.development` 填写 `SUPABASE_URL`、`SUPABASE_PUBLISHABLE_KEY` 和至少 32 个字符的 `BFF_INTERNAL_TOKEN`。
3. 启动前端和 BFF。

   ```sh
   pnpm dev --filter=frontend --filter=bff
   ```

4. 打开 `http://localhost:3000/login/`。BFF 应在 `http://127.0.0.1:4000/health` 返回 `status: "ok"`。实际收件、Windows 打包和常见故障处理见[开发与联调](doc/development.md)。

## 深入阅读

| 我想了解 | 入口 |
| --- | --- |
| 项目各类文档放在哪里 | [文档索引](doc/README.md) |
| 各进程现在怎么启动、认证经过哪里 | [系统现状](doc/architecture/current.md) |
| 系统要解决的问题、业务流程与技术分工 | [目标架构](doc/architecture/target.md) |
| 为什么保留独立 BFF | [架构决策 0001](doc/architecture/decisions/0001-keep-independent-bff.md) |
| 早期方案和图件证据 | [历史资料](doc/archive/README.md) |
| HTTP 接口如何调用、行为验收到哪一步 | [OpenAPI](apps/bff/openapi.json) · [OpenSpec 索引](openspec/README.md) |
| 怎样贡献代码与维护文档 | [开发与联调](doc/development.md#提交和发布) · [文档写法](doc/writing.md) · [代理协作入口](AGENTS.md) |

## 包级文档

| 应用 | 职责 |
| --- | --- |
| [Frontend](apps/frontend/README.md) | Next 静态前端 |
| [Desktop](apps/desktop/README.md) | Electron 桌面壳与打包 |
| [BFF](apps/bff/README.md) | 认证、会话和 HTTP 接口 |
| [Backend](apps/backend/README.md) | 本地业务服务入口 |

共享包文档见 [UI](packages/ui/README.md)、[i18n](packages/i18n/README.md)、[types](packages/types/README.md)、[config](packages/config/README.md)、[request](packages/request/README.md)、[TypeScript 配置](packages/typescript-config/README.md)及 [Vitest 配置](packages/vitest-config/README.md)。

## 许可证

[MIT](LICENSE)。
