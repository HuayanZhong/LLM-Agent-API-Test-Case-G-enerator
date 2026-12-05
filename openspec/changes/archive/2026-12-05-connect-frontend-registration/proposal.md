# Proposal

## Why

Supabase 已配置注册验证码邮件，前端注册演示需要接入真实账号流程。

## What Changes

- BFF 提供邮箱密码注册、重发与八位验证码校验。
- 前端在服务受理后开始倒计时，校验成功后建立会话并进入工作台。
- 用户已收到验证码时，可用邮箱和验证码继续验证，包括刷新页面后的场景。

## Capabilities

### New Capabilities

- `bff-signup-api`：注册验证码服务契约。

### Modified Capabilities

- `register-page`：接入真实发码与验证码校验。

## Impact

涉及 BFF 认证模块、前端注册页、双语文案、测试与 OpenAPI。
