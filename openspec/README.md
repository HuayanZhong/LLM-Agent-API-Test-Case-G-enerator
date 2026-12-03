# OpenSpec 规格索引

- [已归档的规格基线](specs/)记录已经完成归档的行为。判断当前代码时，还要对照[活跃变更](changes/)里的差量规格和验收清单。
- 每个变更的 `proposal.md` 记录范围，`design.md` 记录技术决策，`specs/` 记录预期行为，`tasks.md` 记录实现与验收。[`changes/archive/`](changes/archive/)是历史记录。

## 当前认证变更

| 变更 | 代码中的行为 | 待验收 |
| --- | --- | --- |
| [登录和会话](changes/connect-frontend-auth/tasks.md) | 登录、恢复、续期、退出 | 打包版 Electron 使用真实账号的完整流程 |
| [邮箱注册](changes/connect-frontend-registration/tasks.md) | 八位邮箱验证码、重发、验证后进入工作台 | 新邮箱实际收件、填写验证码、进入工作台 |

主规格中的登录和注册页面仍保留此前归档的演示基线。上表的活跃变更描述现有实现。差量规格沿用部分场景标题用于匹配基线，实际行为按 `WHEN` / `THEN` 正文理解。端点、请求体和响应见 [BFF OpenAPI](../apps/bff/openapi.json)。

```sh
pnpm exec openspec list
pnpm exec openspec validate --all --strict
```

结构校验通过说明规格文件符合约定。真实邮件和桌面端联调进度记录在各自的验收清单里。
