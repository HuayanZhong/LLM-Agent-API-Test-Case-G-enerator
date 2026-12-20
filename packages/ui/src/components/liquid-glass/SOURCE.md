# Liquid Glass 原版来源

原始作者为 Bilal Abdullah Gürşen，仓库 https://github.com/bilalgursen/liquid-glass ，MIT 许可见同目录 LICENSE。

通过 LeiBox 官方注册表安装
- https://leibox.pantoria.cn/r/liquid-glass-select.json
- https://leibox.pantoria.cn/r/liquid-glass-theme-toggle.json

已阅读两个文档页提供的复刻提示词。提示词要求保留原版着色器、弹簧与色板、带 signed-pow 修复的光带及 MIT 许可。当前保留 engine、glass-popup、glass-layer、dom-snapshot、glass-gather、glass-sweep 和 glass-wave 模块。

本地适配
- CLI 安装后移入共享 UI 包，theme-turn 的动态 import 改为相对路径。
- 采用原版 UI SDK 选择器，主题切换通过原版 theme-turn 提交给 next-themes。
- 未使用示例包装器中的 Hugeicons，删除该示例包装器及对应依赖。
- 上游渲染模块保留原始布局数值、颜色和公开备用方法。文件级 ts-nocheck 仅用于兼容上游未启用的 noUncheckedIndexedAccess 规则，应用侧适配器保持严格检查。
- 上游文件排除格式、Lint、Knip 未使用导出与 jsdom 行覆盖率扫描，实际折射、生命周期与交互由浏览器验收。升级时重新对照注册表。


- 标题栏增加可选 integrated 属性，将静止透镜的 Fresnel 强度设为原值的 0.32，其他用途默认保留原值。应用移除演示 CSS 白底，主题变化时重建选择器材质以避免旧背景采样。
- 页面光带的两种转场在保存焦点时穿透 Shadow DOM，恢复实际键盘目标；仅在用户未移向其他控件时恢复，不修改光带与弹簧参数。
