# PixelToggle 原版来源

来源为 LeiBox 像素日夜开关 https://leibox.pantoria.cn/docs/animations/pixel-toggle ，页面注明作者 Zsolt Kacso。

通过页面下载的 leibox-pixel-toggle-react.zip 保留 PixelToggleEngine.js、PixelToggleEngine.d.ts 与 motion-runtime.ts。页面复刻提示词包含 SDF 磨砂玻璃、RGB 边缘折射、Canvas 像素遮罩、粒子弹簧、环形光带、拖拽与回弹参数。本地复用完整原生内核，未用 SVG 替代。

本地适配
- 场景逻辑留白从 720×540 调整为 560×300，父容器按标题栏高度等比缩放。覆盖 .pixel-switch 的场景缩放为 .94。轨道、滑块、着色器与物理常量保持原值。
- 使用原版 sound 选项关闭声音。
- 将开关可读名称接到中英文案，checked 日间值反向对应 next-themes 的 dark 状态。
- 通过 onCheckedChange 触发原版页面光带转场。挂载、更新与卸载调用原版控制器。
- motion-runtime 的文件级兼容注释只用于上游未启用的数组索引严格检查，未删除其类型接口。

原下载包 README 要求保留字体与第三方许可声明，原文件内声明保留。

- 背景融入修正：WebGL 使用带 alpha 的非预乘透明画布，轨道外仅保留光晕和柔影的覆盖度，移除演示场景渐变底。Shadow DOM 场景背景设为透明，Canvas 2D 回退继续保留原轨道与像素绘制。

- 轨道融合修正：浅色轨道基色调至 0.985，减少内壁暗化和滑块投影，轨道 alpha 在日间为 0.25、夜间为 0.55。滑块保持完整覆盖度，外部光晕与阴影降低覆盖度。Canvas 2D 回退使用轻透明轨道。像素粒子、拖拽、弹簧和折射计算不变。
