# frontend-auth-session Specification

## Purpose

规范静态导出的前端如何通过 BFF 建立、恢复和结束用户会话，使浏览器及 Electron 工作台的访问控制和故障反馈一致。

## Requirements

### Requirement: 工作台访问

前端 SHALL 提供静态路由 `/workspace/`，只有 BFF 确认会话有效后才展示当前用户和退出入口。确认期间 MUST 显示加载状态。

#### Scenario: 登录后进入工作台
- **WHEN** BFF 认证成功
- **THEN** 前端进入工作台并展示当前用户邮箱

#### Scenario: 无会话直达工作台
- **WHEN** 用户直接访问工作台且没有会话 ID
- **THEN** 页面跳转到登录页

### Requirement: 会话恢复

前端 SHALL 在当前窗口的会话存储中保存不透明 ID，并在刷新工作台时通过 `GET /auth/session` 确认会话。密码和 Supabase token MUST NOT 写入浏览器存储。

#### Scenario: 刷新时会话有效
- **WHEN** 用户刷新工作台且会话查询成功
- **THEN** 页面恢复并展示 BFF 返回的用户

#### Scenario: 会话失效
- **WHEN** 会话查询返回 401
- **THEN** 前端清除会话并跳转到登录页

#### Scenario: 会话查询暂时失败
- **WHEN** 会话查询超时、断网或遇到服务错误
- **THEN** 页面保留会话 ID，显示本地化错误和重试入口，且不展示受保护内容

### Requirement: 退出登录

工作台 SHALL 用当前会话 ID 调用 `POST /auth/logout`。

#### Scenario: 退出成功
- **WHEN** BFF 确认退出
- **THEN** 前端清除会话并跳转到登录页

#### Scenario: 退出失败
- **WHEN** BFF 未确认退出
- **THEN** 页面显示本地化错误并允许重试
