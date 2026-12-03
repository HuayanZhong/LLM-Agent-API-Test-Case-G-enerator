# 架构图维护

从[目标架构](../target.md#设计图)选择图件。HTML 可直接在浏览器打开。

- [`source/`](source/) 保存可编辑的 candidate JSON。
- [`viewer/`](viewer/) 保存生成的 HTML 和相邻的交付回执。两者一起从对应 candidate 生成。
- [`doc/_evidence/`](../../_evidence/) 保存历次截图、验证与迭代记录。

## 重新生成单张图

编辑 `source/` 中对应的 candidate。其 `diagram_type`、`meta.quality_profile` 和 `meta.output` 定义图件类型、质量配置及输出路径。

在仓库根目录执行以下 PowerShell 命令。根据本机安装位置设置 Archify 入口，将 `technical-architecture` 改成要生成的图件名称。

```powershell
$archify = Join-Path $env:USERPROFILE '.agents/skills/archify/bin/archify.mjs'
$name = 'technical-architecture'
$candidate = "doc/architecture/diagrams/source/$name.candidate.json"
$spec = Get-Content -LiteralPath $candidate -Raw | ConvertFrom-Json
$review = Join-Path ([IO.Path]::GetTempPath()) ("archify-" + [Guid]::NewGuid())
node $archify finalize $spec.diagram_type $candidate $spec.meta.output --quality $spec.meta.quality_profile --out-dir $review --json
```

成功后打开输出文件，检查文本与连线。需要独立核对产物时，运行 `node $archify check $spec.meta.output --require-provenance`。
