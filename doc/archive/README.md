# 历史资料

这里保存早期评审、备选方案和当时的图件，便于回看设计为什么变化。了解当前实现请查[系统现状](../architecture/current.md)，讨论后续方向请看[两张总图](../architecture/target.md)。

## 审查记录

- [架构链路审查](reviews/flow-review.md)对照 `e992f66` 时的六张图，讨论任务、判定、知识回流与复验。当时的用例和数据关系可用于讨论，尚未确定的细节留给后续变更。
- [BFF 早期审查与方案](reviews/bff.md)保留当时的验证结果、进度传输方案和参考资料。正式采纳的决定见 [ADR 0001](../architecture/decisions/0001-keep-independent-bff.md)。

## 图件与证据

[原图源文件](diagrams/source/)保存审查时的六份快照。旧版细节图可单独查看，包括[主链数据模型](diagrams/viewer/erd-core.html)、[知识与协同模型](diagrams/viewer/erd-knowledge.html)、[检索与回流](diagrams/viewer/rag-dataflow.html)和[外部协同](diagrams/viewer/a2a-lifecycle.html)。

[生成证据](evidence/README.md)按当时的文件和路径保留。旧图源中的输出位置也沿用历史值。重绘当前总图请使用[现行图源](../architecture/diagrams/README.md)，避免覆盖新版。
