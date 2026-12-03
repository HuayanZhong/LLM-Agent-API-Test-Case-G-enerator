# 系统现状

这页用于理解当前代码怎样运行，以及认证故障应该从哪里查。用例生成、执行和进度流的设计见[目标架构](target.md)。

## 运行边界

| 组件 | 开发或部署方式 | 当前职责 |
| --- | --- | --- |
| [Frontend](../../apps/frontend/README.md) | 开发态由 Next 提供页面。打包后作为静态文件交给 Electron | 登录、注册、工作台与浏览器会话 ID |
| [Desktop](../../apps/desktop/README.md) | 开发态打开 Next 地址。打包态加载 `app://bundle/` | 窗口、静态资源和最小 preload 桥 |
| [BFF](../../apps/bff/README.md) | 独立 NestJS 进程，默认监听 `127.0.0.1:4000` | 认证、会话存储、续期、退出和 HTTP 契约 |
| [Backend](../../apps/backend/README.md) | 独立 NestJS 进程，默认端口 5000 | 提供 `GET /health` |
| Supabase Auth | 项目配置的外部服务 | 邮箱密码验证、发验证码和凭证签发 |

```mermaid
flowchart LR
  user["使用者"] --> page["登录、注册与工作台"]
  page -->|"HTTP 认证 · 会话请求携带 x-session-id"| bff["BFF"]
  bff -->|"登录、验证码和续期"| auth["Supabase Auth"]
```

浏览器和 Electron 的渲染进程使用同一套页面与 BFF API。桌面打包仅托管静态页面，联调时独立启动 BFF。认证链路经过 Supabase Auth，backend 独立提供健康检查。

## 登录与会话恢复

1. 登录页将邮箱和密码提交给 BFF。BFF 调用 Supabase Auth，把上游凭证留在进程内，向前端返回会话 ID 和用户信息。
2. 前端保存会话 ID 到当前窗口的 `sessionStorage`，转到 `/workspace/`。工作台加载时用 `GET /auth/session` 确认身份，成功后显示用户信息。
3. BFF 在上游凭证临近到期时执行续期。同一会话的并发续期共用一次刷新，写回前核对返回的用户 ID，并确认原会话仍然有效。
4. 用户退出时，BFF 先删除本地会话，再尝试在 Supabase 吊销当前会话。工作台收到退出成功后清除窗口里的 ID。

关键代码位于 [前端认证请求](../../apps/frontend/src/features/auth/auth-api.ts)、[工作台](../../apps/frontend/src/app/workspace/page.tsx)及 [BFF 认证模块](../../apps/bff/src/modules/auth/)。

## 邮箱验证码注册

首次发码提交邮箱和密码。验证阶段提交邮箱和八位验证码，因此已收到验证码的用户刷新页面后也可以继续验证。验证成功后，BFF 创建会话并返回与登录相同的会话摘要，前端直接进入工作台。请求字段和失败响应统一查阅 [OpenAPI](../../apps/bff/openapi.json)。

## 会话故障

| 条件 | 当前行为 |
| --- | --- |
| BFF 重启、会话失效或续期失败 | 会话查询返回 `401`，工作台删除本地 ID 并返回登录页 |
| 浏览器暂时断网或遇到服务错误 | 工作台保留凭证并显示重试入口 |
| 两个请求同时续期，或退出时有续期请求在途 | 并发刷新按会话隔离。已经退出的会话无法被迟到的刷新恢复 |

BFF 的开发浏览器来源为 `http://localhost:3000`，打包渲染来源为 `app://bundle`。来源白名单从 [CORS 配置](../../apps/bff/src/config/cors.ts) 读取。

## 验收入口

[认证 HTTP 测试](../../apps/bff/src/modules/auth/__tests__/auth.http.spec.ts)使用真实本地 HTTP 路由和模拟的 Supabase 响应，覆盖验证码验证、查询和退出。新邮箱实际投递及打包版 Electron 实际认证的验收记录见[两个活跃变更](../../openspec/README.md#当前认证变更)。
