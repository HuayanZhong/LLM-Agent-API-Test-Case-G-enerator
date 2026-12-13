# OpenSpec 规格索引

了解系统方向见[目标架构](../doc/architecture/target.md)。核对某项功能时，先看[已归档的行为规格](specs/)，再查[尚未归档的变更](changes/)是否有相关差量。当前 BFF 请求和响应见 [OpenAPI](../apps/bff/openapi.json)。

## 当前活跃变更

在仓库根目录运行以下命令，查看未归档的变更及任务进度。已完成任务的变更在归档前仍会出现在列表里。

```sh
pnpm exec openspec list
```

变更目录中的 `proposal.md` 说明范围，`design.md` 记录取舍，`specs/` 描述行为差量，`tasks.md` 记录实施与验收。归档后可在[历史变更](changes/archive/)查阅原始记录。

## 认证验收

- [登录与会话恢复](changes/archive/2026-12-05-connect-frontend-auth/tasks.md#验证记录)分别记录了开发浏览器和开发版 Electron 的联调结果。
- [邮箱验证码注册](changes/archive/2026-12-05-connect-frontend-registration/tasks.md)区分接口测试与新邮箱实收验证。
- [发布候选验收](changes/archive/2026-12-06-harden-workspace-toolchain/tasks.md#验证记录)记录了 Windows 打包验证结果及真实邮件、打包版认证的待验项。

## 校验规格

```sh
pnpm exec openspec validate --all --strict
```

该命令检查规格结构。真实服务、邮件投递和桌面端是否通过验收，以对应变更中的验证记录为准。
