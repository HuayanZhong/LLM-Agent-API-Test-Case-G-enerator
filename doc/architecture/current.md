# 系统现状

这页说明各进程怎样运行，以及认证故障应该从哪里查。目前可以登录、注册、恢复会话和退出。用例生成、执行、判定和报告仍处于[目标架构](target.md)阶段。

## 运行边界

| 组件 | 开发或部署方式 | 当前职责 |
| --- | --- | --- |
| [Frontend](../../apps/frontend/README.md) | 开发态由 Next 提供页面。打包后作为静态文件交给 Electron | 登录、注册、工作台与浏览器会话 ID |
| [Desktop](../../apps/desktop/README.md) | 开发态打开 Next 地址。打包态加载 `app://bundle/` | 窗口、静态资源和最小 preload 桥 |
| [BFF](../../apps/bff/README.md) | 独立 NestJS 进程，默认监听 `127.0.0.1:4000` | 认证、会话存储、续期、退出和 HTTP 契约 |
| [Backend](../../apps/backend/README.md) | 独立 NestJS 进程，默认端口 5000 | 提供 `GET /health`、内部 HTTP 边界骨架（请求 ID、统一错误、校验入口）与 Swagger 文档（`/docs`、`/docs-json`）；业务模块尚未接入 |
| Supabase Auth | 项目配置的外部服务 | 邮箱密码验证、发验证码和凭证签发 |

```mermaid
flowchart LR
  user["使用者"] --> page["登录、注册与工作台"]
  page -->|"HTTP 认证 · 会话请求携带 x-session-id"| bff["BFF"]
  bff -->|"登录、验证码和续期"| auth["Supabase Auth"]
```

浏览器和 Electron 使用同一套页面与 BFF API。打包版桌面壳只托管静态页面，认证需要独立运行 BFF。当前认证链路不经过 Backend。

## 登录与会话恢复

1. 登录页将邮箱和密码提交给 BFF。BFF 调用 Supabase Auth，把上游凭证留在进程内，向前端返回会话 ID 和用户信息。
2. 前端保存会话 ID 到当前窗口的 `sessionStorage`，转到 `/workspace/`。工作台加载时用 `GET /auth/session` 确认身份，成功后显示工作台外壳：顶栏（空间切换、语言与主题入口）、左侧分组导航与内容区；当前空间 ID 与页面写入查询参数。工作台支持搜索示例空间、临时新建和浏览测试路径。临时空间刷新或退出后清空，业务模块仍为静态预览。
3. BFF 查询会话时，若上游凭证临近到期就执行续期。同一会话的并发续期共用一次刷新，写回前核对返回的用户 ID，并确认原会话仍然有效。
4. 用户退出时，BFF 先删除本地会话，再尝试在 Supabase 吊销当前会话。工作台收到退出成功后清除窗口里的 ID。

关键代码位于 [前端认证请求](../../apps/frontend/src/features/auth/api/auth-api.ts)、[会话门禁](../../apps/frontend/src/features/auth/hooks/use-session.ts)与[工作台外壳](../../apps/frontend/src/features/workspace/shell/workspace-page.tsx)，以及 [BFF 认证模块](../../apps/bff/src/modules/auth/)。

## 邮箱验证码注册

首次发码提交邮箱和密码。验证阶段提交邮箱和八位验证码，因此已收到验证码的用户刷新页面后也可以继续验证。验证成功后，BFF 创建会话并返回与登录相同的会话摘要，前端直接进入工作台。请求字段和失败响应统一查阅 [OpenAPI](../../apps/bff/openapi.json)。

## 会话故障

| 条件 | 当前行为 |
| --- | --- |
| BFF 重启、会话失效或续期失败 | 会话查询返回 `401`，工作台删除本地 ID 并返回登录页 |
| 浏览器暂时断网或遇到服务错误 | 工作台保留凭证并显示重试入口 |
| 两个请求同时续期，或退出时有续期请求在途 | 并发刷新按会话隔离。已经退出的会话无法被迟到的刷新恢复 |

BFF 的开发浏览器来源为 `http://localhost:3000`，打包渲染来源为 `app://bundle`。来源白名单从 [CORS 配置](../../apps/bff/src/config/cors.ts) 读取。

认证以外的应用路由默认要求有效会话，健康检查等公开入口由路由显式声明。排查请求时，用响应的 `X-Request-Id` 查 BFF 访问日志。错误体中的 `code` 和 `fields` 供界面选择双语提示，响应契约见 [BFF 包说明](../../apps/bff/README.md)。

## 验收入口

[认证 HTTP 测试](../../apps/bff/src/modules/auth/__tests__/auth.http.spec.ts)复用生产 HTTP 装配，以模拟的 Supabase 响应覆盖登录、发码、验证、查询和退出。新邮箱实际投递和打包版 Electron 的联调结果见[认证验收](../../openspec/README.md#认证验收)。
