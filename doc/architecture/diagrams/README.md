# 架构图维护

本目录维护[业务架构图](viewer/business-architecture.html)和[技术架构图](viewer/technical-architecture.html)。改图时对照[目标架构](../target.md)，检查职责边界、箭头方向和人工确认点。实现细节在相关变更中说明。

- [`source/`](source/) 保存可编辑的 candidate JSON。
- [`viewer/`](viewer/) 保存生成的 HTML 和相邻的交付回执。两者一起从对应 candidate 生成。
- [历史资料](../../archive/README.md)保存早期设计与验证记录。归档快照保留原始路径，不作为当前重绘的输入。

## 重新生成单张图

编辑 `source/` 中对应的 candidate。其 `diagram_type`、`meta.quality_profile` 和 `meta.output` 定义图件类型、质量配置及输出路径。

现有两张图使用 Archify 3.3.5 生成，包含图间跳转。根据本机安装位置调整工具路径，在仓库根目录运行以下 PowerShell 命令。重绘业务图时把名称改成 `business-architecture`。

```powershell
$archify = Join-Path $env:USERPROFILE '.agents/skills/archify/bin/archify.mjs'
$name = 'technical-architecture'
$candidate = "doc/architecture/diagrams/source/$name.candidate.json"
$spec = Get-Content -LiteralPath $candidate -Raw -Encoding utf8 | ConvertFrom-Json
$review = Join-Path ([IO.Path]::GetTempPath()) ("archify-" + [Guid]::NewGuid())
node $archify finalize $spec.diagram_type $candidate $spec.meta.output --quality $spec.meta.quality_profile --out-dir $review --json
```

生成后运行 `node $archify check $spec.meta.output --require-provenance` 核对源文件和产物。打开 HTML 检查文字与连线，并从业务图的“测试用例与数据生成”进入技术图，再返回业务图。
