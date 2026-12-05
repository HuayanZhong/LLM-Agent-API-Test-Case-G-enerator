# Proposal

## Why

登录页仍使用演示提交，BFF 已提供真实登录、会话查询与退出。接通三条接口后，用户可以用已有账号进入工作台，后续业务页面也有统一的会话入口。

## What Changes

- 登录表单提交至 BFF 并展示本地化反馈。
- 提供最小工作台入口，支持刷新后恢复会话、会话失效回跳和退出。
- 隔离 BFF 的并发会话续期，退出仅吊销当前会话。
- 在开发浏览器与打包 Electron 中验收静态路由和认证请求。业务接口导入与 gRPC 进度订阅分别在后续变更中交付。

## Capabilities

### New Capabilities

- `frontend-auth-session`：前端会话恢复、工作台访问和退出。

### Modified Capabilities

- `login-page`：将登录提交从演示切换至真实认证。
- `bff-auth-api`：明确续期隔离与退出范围。

## Impact

涉及 `apps/frontend`、`apps/bff`、`packages/i18n`、现有共享请求与类型契约、认证测试和项目状态文档。注册页由独立变更交付。
