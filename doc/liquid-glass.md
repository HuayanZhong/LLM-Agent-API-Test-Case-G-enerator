# 流光磨砂玻璃样式

本文把 Figma 教程《流光磨砂玻璃教程》（8 页，4 层物理质感）整理成可迁移到 `packages/ui` 的样式规范：色板、尺寸缩放、玻璃体配方、暗色适配与组件参数。读者按本文能把现有 shadcn 组件改成同一套材质，而不必回看教程截图。试验稿在本地 `scratch/glass-ui-lab.html`（已加入 `.gitignore`，不随仓库分发）。

## 1. 风格定位

- **厚玻璃，不是霓虹**：颜色只作为“玻璃背后的色斑”存在，玻璃本身是白色半透明的厚片；一旦让颜色盖过主体，就会读成发光塑料。
- **四层固定顺序**：色斑 → 玻璃体 → 顶光柔光 → 蚀刻图标。层序错了，后面所有参数都救不回来。
- **光向固定左上 315°**：描边、内阴影、投影、高光全部遵守同一光源，不随组件位置变化。
- **桌面优先**：按 1280×800 以上窗口设计；窄屏只保证不破版，不作为验收目标。

## 2. 色板

| 角色 | 冷光 Cool | 暖光 Warm |
|---|---|---|
| 左上古斑 | `#76D4FF` 冰青蓝 | `#FF9FA8` 蜜桃粉 |
| 右上色斑 | `#F4B0F0` 樱花粉 | `#FFE28A` 香槟金 |
| 中核色斑 | `#B8C7FF` 淡薰衣草 | `#FFD0B8` 柔杏色 |
| 棱镜 A | `#8ADFFF` | `#FFAAB5` |
| 棱镜 B | `#D4C5FF` | `#FFE79E` |
| 棱镜 C | `#FFD6F2` | `#FFF6E0` |
| 危险色 | `#A4515F`（暗色 `#FFC0C8`） | 同左 |

文字与线条只用中性色：浅色 `#171C28 / #454D60 / #6B7486`，暗色 `#EDEFF7 / #B4BBCC / #8A93A7`。字体沿用 `globals.css` 的四套系统栈（Segoe UI Variable / 等线 Light / Bahnschrift / Cascadia Mono），不引入 webfont。

## 3. 尺寸缩放

教程以 180×180 画框为基准。落地时按玻璃高度取比例 `k = 高度 / 180`，所有阴影位移、模糊半径、描边宽度乘以 `k`。色斑模糊不跟 `k`，跟色斑自身直径走：`模糊 ≈ 直径 × 0.35`。

| 元素 | 基准值（180 框） | 缩放规则 |
|---|---|---|
| 色斑直径 | 136 / 140 / 112 | 框高 76% / 78% / 62% |
| 色斑模糊 | Layer Blur 48 | 直径 × 0.35（96px 按钮约 26px，198px 卡片约 52px） |
| 背景模糊 | Background blur 32 | 高度 × 0.22–0.26（96px 用 24，198px 用 44） |
| 切面描边 | 2px inside | 2 × `k`，最细不低于 1px |
| 六条特效 | 见第 6 节 | 位移 / 模糊 / Spread 全部 × `k` |
| 圆角 | R内 = R外 − Padding | 嵌套容器逐层递减，保持同心 |

## 4. 色斑层

三个圆按“倒品字”叠放，必须贴在玻璃框内（`inset: 0`），**不要**挂在更大的容器上按宽度摆——那会把三色散到四角，位置全偏。

```css
.aura { position: absolute; inset: 0; pointer-events: none; }
.aura i { position: absolute; border-radius: 50%; aspect-ratio: 1; filter: blur(var(--ab)); opacity: var(--ao); }
.aura .o1 { left: -11%; top: -3%;    height: 76%; background: var(--orb-a); }
.aura .o2 { right: -12%; top: -3%;   height: 78%; background: var(--orb-b); }
.aura .o3 { left: 50%; bottom: -2%;  height: 62%; transform: translateX(-50%); background: var(--orb-c); }
```

- 左右各探出 11–12%（教程 10–15%），父级不能裁切，否则出现硬方边。
- 填充用纯色 + 透明度：亮色 30–34%，暗色 38–42%，等效教程的 Fill 24–38%。
- 三圆在中间要大幅重叠成一片云；如果三个圆各自独立，说明尺寸或位移不对。

页面环境用同一组色斑放大铺设（左上蓝 26%、右上粉 24%、中下薰衣草 22%），底色 `#F6F7FB → #EDF0F6 → #F1F0F6`。

## 5. 玻璃体

```css
.glass {
  background:
    linear-gradient(135deg,
      rgba(255,255,255,.30) 0%,
      rgba(255,255,255,.44) 46%,
      rgba(255,255,255,.58) 100%),
    linear-gradient(118deg,
      rgba(138,223,255,.30) 4%,
      rgba(212,197,255,.30) 52%,
      rgba(255,214,242,.30) 96%);
  backdrop-filter: blur(var(--bk)) saturate(1.28);
}
```

- 上层白渐变沿 135° 从 30% 到 58%：上半透出彩光，下半更乳白。
- 下层三棱镜 28–30%，冷 / 暖各一组；它负责“上半透彩”，不是表面着色。
- 切面描边 2px inside，白色亮度 100% → 18% → 95%，沿 135°：左上迎光、中间最弱、右下反光。用 `mask` 做内描边：

```css
.glass::before {
  content: ""; position: absolute; inset: 0; border-radius: inherit; padding: 2px;
  background: linear-gradient(135deg, #fff 0%, rgba(255,255,255,.18) 48%, rgba(255,255,255,.95) 100%);
  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  -webkit-mask-composite: xor;
  mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  mask-composite: exclude;
  pointer-events: none;
}
```

## 6. 六条特效

按 `k = 高度 / 180` 缩放，亮色取值为：

| # | 特效 | 参数 | 作用 |
|---|---|---|---|
| 1 | Background blur | 高度 × 0.22–0.26 | 磨砂感，把色斑揉糊 |
| 2 | 内阴影 | `3k 4k 9k #B8C8F2 36%` | 左上冷色倒角 |
| 3 | 内阴影 | `1.5k 1.5k 3k #FFF 95%` | 迎光锐利亮边 |
| 4 | 内阴影 | `-4k -5k 7k 1k #FFF 100%` | 底部强亮边 |
| 5 | 投影 | `6k 12k 18k -1k #1C2338 22%` | 近距离接触影 |
| 6 | 投影 | `16k 28k 40k -2k #182036 18%` | 远距悬浮影 |

```css
box-shadow:
  inset calc(3px * var(--k)) calc(4px * var(--k)) calc(9px * var(--k)) rgba(184,200,242,.36),
  inset calc(1.5px * var(--k)) calc(1.5px * var(--k)) calc(3px * var(--k)) rgba(255,255,255,.95),
  inset calc(-4px * var(--k)) calc(-5px * var(--k)) calc(7px * var(--k)) calc(1px * var(--k)) rgba(255,255,255,1),
  calc(6px * var(--k)) calc(12px * var(--k)) calc(18px * var(--k)) calc(-1px * var(--k)) rgba(28,35,56,.20),
  calc(16px * var(--k)) calc(28px * var(--k)) calc(40px * var(--k)) calc(-2px * var(--k)) rgba(24,32,54,.17);
```

## 7. 高光与图标

- **顶光柔光**：`.glass::after` 叠两层径向渐变，左上白 42%、右下白 22%，默认 `opacity: .9`，悬停升到 1。高光位置固定，**不跟随鼠标**——扫光会破坏磨砂的静止感。
- **蚀刻图标**：颜色 `rgba(58,66,88,.52)`（暗色 `rgba(236,238,246,.60)`），加 `drop-shadow(0 1px 0 rgba(255,255,255,.55))`（暗色反过来用黑），低对比、像嵌进玻璃，不做高饱和着色。
- **圆角**：CSS 没有 Figma 的 Corner Smoothing 60%，用普通 `border-radius` 近似；浏览器支持 `corner-shape` 时可作渐进增强。

## 8. 暗色适配

暗色不是反相，也不另造夜景。**页面背景仍是同一组三色斑的倒品字**，只把底色换成深灰黑：

- 页面底色 `#0A0D14 → #070A10`，三色斑透明度 26–30%，外加一圈 `rgba(1,2,5,.52)` 暗角；不要星点、极光带。
- 玻璃白填充压到 8% → 13% → 18%，棱镜保持 30% 左右；玻璃内再叠一层 `rgba(4,7,13,.28 → .05)` 烟幕。
- 2px 描边、内阴影、双投影全部保持白色 / 冷灰，**不做彩色外发光**，否则读成霓虹。
- **内容面板必须加烟幕**：在填充之上叠 `linear-gradient(180deg, rgba(3,6,12,.30), rgba(3,6,12,.52))`，把背光压下去；否则白字在浅色玻璃上只有 2–3:1。
- 小面积玻璃（搜索条、OTP、播放键、取消按钮）再加 `rgba(7,10,16,.42)` 暗底，避免被背光洗白。
- 展台（plate）用 `rgba(15,20,30,.72)` + 顶部 5% 白光，保持干净，不加点阵与暗角。

明暗切换用 `.dark` 类，对齐 shadcn 的 `@custom-variant dark (&:is(.dark *))`；冷暖与明暗是两个正交维度。

## 9. 组件参数

试验稿实测参数（宽 × 高，`k` 与背景模糊）：

| 组件 | 尺寸 | `k` | 背景模糊 | 色斑档 |
|---|---|---|---|---|
| Button（圆形图标） | 96×96 | .53 | 24px | sm（26px） |
| Card（媒体卡） | 348×198 | 1.05 | 44px | lg（52px） |
| Card（数据卡） | 314×170 | .95 | 40px | lg（52px） |
| Input（搜索条） | 442×56 | .50 | 26px | md（48px） |
| Command（列表面板） | 442×230 | .62 | 30px | md（48px） |
| InputOTP | 284×66 | .55 | 24px | xs（18px） |
| DropdownMenu | 298×155 | 1.00 | 36px | lg（52px） |
| Menu 取消按钮 | 298×46 | .60 | 28px | — |
| Checkbox 面板 | 332×200 | .80 | 30px | md（48px） |

小面板的 `k` 可在 0.5–1.05 间按可读性微调：低于 0.5 时描边和投影会消失，高于 1.05 时阴影会拖脏。

## 10. 交互

- **悬停**：只做两件事——玻璃高光透明度 `.9 → 1`，行内条目换成“渐变底 + 顶边内高光”。不做位移跟随、不做扫光。
- **按压**：按钮 `translateY(-1px) scale(.97)`；卡片不缩放。
- **焦点**：2px 外描边 `rgba(112,126,196,.55)`（暗色同值），offset 2–3px；行内焦点用负 offset。
- **动效**：冷暖和明暗切换用 0.6s 交叉淡入；`prefers-reduced-motion` 下全部关闭。

## 11. 可访问性

- 浅色正文对玻璃底 ≥ 7:1，辅助文字 ≥ 4.5:1；教程给出的白底基准为 9.94 / 7.16 / 5.28 / 5.02:1。
- 暗色实测：面板正文约 7:1，危险项 5:1 以上；达不到时先加烟幕，不要靠加粗字体硬撑。
- 图标按钮必须有 `aria-label`；装饰性色斑、高光层 `aria-hidden="true"`。
- 背景模糊不可用时（`prefers-reduced-transparency`），退化为不透明底色 + 原有描边，文字对比不变。

## 12. 迁移到 packages/ui

1. 在 `globals.css` 增加一组 `--lg-*` token：色斑、棱镜、填充三段、描边三段、六条阴影、烟幕与描边宽度；`.dark` 下只覆盖数值，不改结构。
2. 抽一个 `glass-surface` 工具类承载背景双层、六条阴影与 `backdrop-filter`；组件只传 `--lg-k`、`--lg-blur`、圆角三个变量。
3. 页面环境层（三色斑背景）放在布局组件统一提供，组件不各自画背景；一个页面最多两层玻璃叠加。
4. 按第 9 节表格接入 Button / Card / Input / InputOTP / DropdownMenu / Checkbox 的玻璃变体，保留原组件的语义与键盘行为。
5. 校准：冷 / 暖 × 亮 / 暗四组截图对照，检查对比度、色斑位置与描边亮度；再跑 `pnpm --filter @workspace/ui test` 与 `check-types`。

## 13. 常见翻车

| 现象 | 原因 | 修法 |
|---|---|---|
| 玻璃边缘出现硬方边 | 父容器裁切了色斑 | 父级 `overflow: visible`，不裁切 |
| 像刺眼霓虹 | 色斑 Fill > 50% 且全部外溢 | 填充降到 24–38%，只让外缘轻微溢出 |
| 三色散在四角 | 色斑层挂在更大的容器上按宽度摆 | 色斑层 `inset: 0` 贴玻璃框 |
| 暗色白字看不清 | 内容面板被背光提亮 | 面板加烟幕，小玻璃加暗底 |
| 暗色像发光塑料 | 彩色外发光、玻璃下方彩色反光 | 去掉彩色光，只保留白描边与冷灰投影 |
| 高光像手电筒 | 高光跟随鼠标 | 固定左上，悬停只提亮 |
| 组件互相洗白 | 玻璃叠玻璃 | 一层玻璃 + 一层实底展台，最多两层 |

## 14. 参考

- 教程：Figma 源文件 · 0 基础教程《流光磨砂玻璃教程》01–08 页。
- 试验稿：`scratch/glass-ui-lab.html`（六类组件 × 冷 / 暖 × 亮 / 暗，本地文件，已忽略）。
- 现有 token 与字体栈：[globals.css](../packages/ui/src/styles/globals.css)；现有界面规范：[界面样式设计](ui-design.md)。
