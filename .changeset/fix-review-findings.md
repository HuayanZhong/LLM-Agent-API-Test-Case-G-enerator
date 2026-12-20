---
"frontend": patch
"@workspace/ui": patch
"@workspace/i18n": patch
---

修复未知地址与根跳转页缺少标题栏拖拽区、404 页缺少语言与主题入口的问题，新增中英文 404 页面文案；把像素主题开关的标题栏缩放改为 `mountPixelToggle` 选项，使 CSS、着色器与拖拽换算使用同一比例；修复光带懒加载期间连续切换被旧提交覆盖的问题。玻璃选择器移除 `ts-nocheck` 并同步来源与许可说明。