# 目标架构

本页描述论文目标和后续业务设计。已可运行的认证、桌面壳和服务边界见[系统现状](current.md)。

## 业务闭环

1. 输入接口与相关页面信息，生成测试用例和测试数据。
2. 执行用例并保留实际结果。
3. 与正常现场记录或知识检索结果进行比对，需要时按记录重放复验。
4. 经人工确认后产出测试报告，符合条件的正常现场可沉淀回知识库。

唯一交付物是测试报告，内容聚焦诊断和复验结果。对被测系统的源代码修改由团队既有流程处理。

## 服务分工与进度链路

Frontend 展示任务和结果，BFF 负责接入、会话和进度转发，backend 负责用例生成与执行。进度链路规划为 BFF 订阅 backend 的 gRPC 服务端流，再通过 SSE 向前端推送。消息字段、重连、取消和错误映射需在相应 OpenSpec 变更里定义并验收。

模块、契约、部署与验证建议见 [BFF 架构审查与演进](bff.md)。

## 设计图

| 图件 | 阅读目的 |
| --- | --- |
| [业务架构](diagrams/viewer/business-architecture.html) | 理解角色、任务、判定与结果分流 |
| [目标技术架构](diagrams/viewer/technical-architecture.html) | 理解应用、外部系统和业务服务的目标分工 |
| [RAG 数据流](diagrams/viewer/rag-dataflow.html) | 查阅索引、检索与知识回流 |
| [A2A 生命周期](diagrams/viewer/a2a-lifecycle.html) | 查阅派发、回执与复验 |
| [主链数据模型](diagrams/viewer/erd-core.html) | 查阅接口、用例、执行、基线和报告 |
| [知识与协同数据模型](diagrams/viewer/erd-knowledge.html) | 查阅 GraphRAG、OKF、A2A 的数据关系 |

源文件、历史证据和再生成步骤见[架构图维护](diagrams/README.md)。
