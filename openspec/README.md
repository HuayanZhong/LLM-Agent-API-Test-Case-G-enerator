# OpenSpec 规格索引

- [已归档的规格基线](specs/)记录已经完成归档的行为。判断当前代码时以主规格为准；存在活跃变更时，再对照[活跃变更](changes/)里的差量规格和验收清单。
- 每个变更的 `proposal.md` 记录范围，`design.md` 记录技术决策，`specs/` 记录预期行为，`tasks.md` 记录实现与验收。[`changes/archive/`](changes/archive/)是历史记录。

## 当前活跃变更

当前没有活跃变更。登录、注册、会话、BFF HTTP 边界与 backend HTTP 边界的行为已合并进主规格；历史差量与验收记录见 [`changes/archive/`](changes/archive/)。2026-12-07 的 backend 骨架与 Swagger 记录见 [`archive/2026-12-07-add-backend-skeleton/`](changes/archive/2026-12-07-add-backend-skeleton/proposal.md)；2026-12-06 的工具链加固与待验记录见 [`archive/2026-12-06-harden-workspace-toolchain/`](changes/archive/2026-12-06-harden-workspace-toolchain/proposal.md)。

主规格描述现有实现。端点、请求体和响应见 [BFF OpenAPI](../apps/bff/openapi.json)。

```sh
pnpm exec openspec list
pnpm exec openspec validate --all --strict
```

结构校验通过说明规格文件符合约定。真实邮件和桌面端联调进度记录在各自的验收清单里。
