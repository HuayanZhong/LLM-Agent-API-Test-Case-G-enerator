# 文档索引

初次了解项目，先看[系统现状](architecture/current.md)，再看[目标架构](architecture/target.md)。前者说明现在能运行什么，后者用两张图说明系统准备解决什么问题。

## 使用和开发

- [开发与联调](development.md)用于启动服务、排查认证、检查构建和了解发布流程。
- [BFF OpenAPI](../apps/bff/openapi.json)列出当前请求和响应。[包级文档](../README.md#包级文档)说明各应用和共享包的本地用法。
- [OpenSpec 索引](../openspec/README.md)指向行为规格、进行中的变更与验收记录。

## 设计方向

- [业务架构图](architecture/diagrams/viewer/business-architecture.html)展示用例生成、执行、判定、复验和知识沉淀。
- [技术架构图](architecture/diagrams/viewer/technical-architecture.html)展示应用、智能体与外部系统的分工。接入层的职责见 [BFF 与后端的分工](architecture/bff.md)。
- [界面设计](ui-design.md)说明认证页与工作台外壳的视觉与交互原则。

## 决策与历史

[ADR 0001](architecture/decisions/0001-keep-independent-bff.md)记录独立 BFF 的取舍。早期审查、旧图和生成证据收在[历史资料](archive/README.md)，供追溯当时的思路。

维护文档时可参考[文档写法](writing.md)和[架构图维护](architecture/diagrams/README.md)。
