# 文档写法与示例

每份文档开头用一两句话说明读者能完成什么、适用哪个环境或状态。标题写具体任务或主题，命令、端口和契约从各自的事实来源引用。维护范围见[文档同步规则](../.claude/rules/doc-sync.md)。

## 各类文件的最小结构

| 文件 | 写作顺序 | 仓库示例 |
| --- | --- | --- |
| 项目 `README.md` | 项目解决什么问题 → 目前可体验的内容 → 快速开始 → 深入阅读 | [根 README](../README.md) |
| 开发或排障指南 | 目标和前置条件 → 编号步骤 → 预期结果 → 常见错误 | [启动前端与 BFF](development.md#启动浏览器和-bff) |
| 当前架构 | 运行边界 → 关键流程 → 失败时的行为 → 代码和验证入口 | [系统现状](architecture/current.md) |
| 目标架构 | 目标与边界 → 组件分工 → 拟议链路 → 对应设计图 | [目标架构](architecture/target.md) |
| 架构决策 ADR | 状态 → 背景和约束 → 备选方案 → 决策 → 后果 | [保留独立 BFF](architecture/decisions/0001-keep-independent-bff.md) |
| 规格与验收 | 可观察的行为 → 条件与结果 → 验证环境、结果及证据 | [OpenSpec 索引](../openspec/README.md) |
| `AGENTS.md` / `CLAUDE.md` | `AGENTS.md` 是唯一规则正文；`CLAUDE.md` 只写 `@AGENTS.md` 一行 | [根 AGENTS](../AGENTS.md) · [BFF AGENTS](../apps/bff/AGENTS.md) |

## 写步骤和预期结果

步骤用动词开头。先写命令在哪个目录运行，再给可复制的命令。紧接着写成功时看到的结果，以及失败时首先检查哪里。示例中的项目地址、账号和密钥使用占位值。

例如写「从仓库根启动前端和 BFF」比写「启动项目」更容易照做。读者执行命令后，应能通过 `/health` 看到 `status: "ok"` 及对应服务名。参考 [Playwright 上手文档原稿](https://github.com/microsoft/playwright/blob/main/docs/src/intro-js.md)和 [Google 步骤写作指南](https://developers.google.com/style/procedures)。

## 写架构、选型和验收

- **架构图**说明视角与阶段。节点写职责或部署进程，连线写方向、协议或业务动作。用短段落解释图上最重要的交互，再链接源码。参考 [Backstage 架构原稿](https://github.com/backstage/backstage/blob/master/docs/overview/architecture-overview.md)和 [C4 图示规范](https://c4model.com/diagrams/notation)。
- **ADR**一个编号文件只写一项决策。给出实际考虑过的方案、约束和所接受的代价。新决策替换旧决策时，在两处记录中互相链接。参考 [Backstage ADR 011 原稿](https://github.com/backstage/backstage/blob/master/docs/architecture-decisions/adr011-plugin-package-structure.md)和 [MADR 模板](https://github.com/adr/madr/blob/develop/template/adr-template.md)。
- **验收记录**写实际环境、操作、结果和证据链接。模拟上游的接口测试、真实邮件投递和打包版验证各自记录。验收未完成时保留待办。参考 [Kubernetes KEP 的测试与分级验收](https://github.com/kubernetes/enhancements/blob/master/keps/NNNN-kep-template/README.md#test-plan)。

同一项行为可以有几条不同的证据。以邮箱验证码为例，HTTP 测试记录 BFF 对八位码的校验和建会话结果，真实收件验收记录 SMTP 投递和注册跳转。两者分别链接到[测试代码](../apps/bff/src/modules/auth/__tests__/auth.http.spec.ts)与[变更清单](../openspec/changes/archive/2026-12-05-connect-frontend-registration/tasks.md)。

提交前从入口逐个点开新增链接，执行新写的命令，并检查「当前」「规划」「待验收」和对应证据是否一致。
