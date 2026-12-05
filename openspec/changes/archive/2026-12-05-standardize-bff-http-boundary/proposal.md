# Proposal

## Why

BFF 的真实启动入口与 HTTP 测试分别装配全局配置，当前风险是生产响应与测试、OpenAPI 逐步偏离。工作台增加受保护的业务接口之前，需要确定统一的错误契约、默认鉴权和排查链路。

## What Changes

- 让生产入口与 HTTP 集成测试共用 Nest 应用装配，用现有 Zod schema 描述并序列化公开 JSON 响应。
- 为 HTTP 错误补充稳定 `code`、`requestId` 和可定位的校验字段。登录、注册、会话恢复和退出沿用已签订的状态码、成功响应和注册错误码。
- 生成并返回请求 ID，记录请求完成时的状态与耗时，同时控制日志和错误响应可公开的信息。
- 默认要求有效会话，显式标记健康检查、登录、邮箱注册和幂等退出等公开路由。
- 同步前端错误解析、中英文反馈和版本化 OpenAPI 快照。续期失败语义沿用活跃认证规格，独立部署和业务 gRPC 在各自变更中推进。

## Capabilities

### New Capabilities

- `bff-http-boundary` — BFF HTTP 响应、错误、请求追踪与路由访问策略。

### Modified Capabilities

## Impact

- `apps/bff` 的启动、认证、健康检查、集成测试和 OpenAPI。
- `apps/frontend` 的认证错误解析和表单反馈。需要新增用户可见文案时同步 `@workspace/i18n`。
- 使用现有 NestJS、Zod、Vitest 与前端请求基础设施。
