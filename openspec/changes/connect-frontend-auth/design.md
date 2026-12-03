# Design

## Context

前端以静态导出运行于浏览器和 Electron。BFF 已有三个认证端点，持有 Supabase token，返回公开的 AuthSession。

## Goals / Non-Goals

接通前端认证闭环。业务页面、真实注册、安装包内的 BFF 进程管理与 gRPC 进度流各自使用后续变更。

## Decisions

- 应用侧集中封装认证请求，复用 `@workspace/request` 和 `@workspace/types`，通过字面量引用 `NEXT_PUBLIC_BFF_URL` 配置 BFF 地址。认证请求关闭自动重试，由用户明确重试。
- 使用当前窗口的 `sessionStorage` 保存不透明会话 ID。同一窗口刷新后可恢复，关闭窗口后重新登录。
- 工作台静态页面在客户端向 BFF 确认身份。访问控制以 BFF 会话校验为准，前端控制展示和导航。
- BFF 为每次认证操作创建独立的 Supabase 客户端。同一会话的并发续期共用一次请求，写回前校验用户 ID 和会话状态。
- 退出先删除本地会话，再以上游 `scope=local` 尝试吊销当前会话。
- 界面按照状态码和请求失败类型使用现有双语文案机制。真实注册由[独立变更](../connect-frontend-registration/)交付。

## Risks / Trade-offs

- 会话凭证可被同源脚本访问。存储范围仅包含当前窗口的不透明 ID。
- BFF 重启会使旧会话失效。工作台按 401 处理并回到登录页。
- Electron 安装包需要外部启动的 BFF。验收记录应注明实际使用的 BFF 地址和启动方式。
