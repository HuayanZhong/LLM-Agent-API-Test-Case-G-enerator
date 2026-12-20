# Spec Delta

## ADDED Requirements

### Requirement: 服务只监听本机回环地址

backend SHALL 默认只绑定 `127.0.0.1`，使 `/health`、`/docs`、`/docs-json` 与内部路由不被局域网访问，与 BFF 的监听约束一致。MUST NOT 默认监听所有网卡。

#### Scenario: 默认启动仅本机可达

- **WHEN** 以默认配置启动 backend
- **THEN** 服务只接受来自本机回环地址的连接

### Requirement: 收到终止信号时优雅关闭

backend 进程 SHALL 在启动时启用关闭钩子。收到 `SIGTERM` 或 `SIGINT` 时 MUST 停止接收新连接、等待在途请求完成并执行已注册的关闭生命周期，再退出进程。MUST NOT 直接中断在途请求。

#### Scenario: 收到 SIGTERM

- **WHEN** 运行中的 backend 进程收到 `SIGTERM`
- **THEN** 进程运行关闭钩子并在在途请求完成后退出
