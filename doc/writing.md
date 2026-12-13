# 文档写法与示例

先看读者想解决什么问题，再选择合适的入口。日常更新通常只需要改动相关段落。哪些文件需要一起改，见[文档同步规则](../.claude/rules/doc-sync.md)。

## 现状、方向和决定怎么区分

以工作台为例，同一件事在不同阶段可以这样写。

- **现状**写今天能验证的行为。[系统现状](architecture/current.md)说明登录后工作台怎样恢复会话，失败时用户会看到什么。
- **方向**写希望达成的结果和职责分工。[目标架构](architecture/target.md)可以说明工作台展示测试进度，接入服务转发进度，后端管理任务。具体通信方式留到联调时评估。
- **已采纳的决定**写当时有哪些选择、为什么这样选、接受哪些代价。比如[独立 BFF 的决策记录](architecture/decisions/0001-keep-independent-bff.md)解释了浏览器和桌面端共用认证服务的原因。
- **讨论记录**保留当时的问题、备选方案和审查基线。回看[历史审查](archive/reviews/)时，按记录中的版本理解旧图和示例。已采纳的结论另指向相应决定或规格。

架构图用箭头表达调用方向或业务动作。可替换的技术选项留在讨论里。涉及具体行为时，从 [OpenSpec](../openspec/README.md) 查主规格、变更和验收记录。

## 操作说明与验收

写操作说明时，给出执行位置、命令、成功信号和最先排查的地方。例如[浏览器联调](development.md#启动浏览器和-bff)提供了健康检查地址和预期响应。变量名引用 [.env.example](../.env.example)，示例使用占位值。

写验收记录时，注明环境、实际操作和观察结果，链接对应证据。认证 HTTP 测试可以验证模拟上游返回后如何建立会话。真实邮件是否送达、打包桌面端能否完成登录，需要各自的[验收记录](../openspec/README.md#认证验收)。未验证的部分标明待验。

## 可参考的写法

按需要查阅 [Google 的步骤写作指南](https://developers.google.com/style/procedures)、[C4 图示说明](https://c4model.com/diagrams/notation)或 [Backstage 的架构决策示例](https://github.com/backstage/backstage/blob/master/docs/architecture-decisions/adr011-plugin-package-structure.md)。
