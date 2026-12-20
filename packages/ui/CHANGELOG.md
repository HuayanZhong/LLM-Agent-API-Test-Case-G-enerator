# @workspace/ui

## 0.7.1

### 🩹 Patch Changes

- 修复未知地址与根跳转页缺少标题栏拖拽区、404 页缺少语言与主题入口的问题，新增中英文 404 页面文案；把像素主题开关的标题栏缩放改为 `mountPixelToggle` 选项，使 CSS、着色器与拖拽换算使用同一比例；修复光带懒加载期间连续切换被旧提交覆盖的问题。玻璃选择器移除 `ts-nocheck` 并同步来源与许可说明。 ([`0351d17`](https://github.com/HuayanZhong/LLM-Agent-API-Test-Case-G-enerator/commit/0351d1701708ead50c47e9e3bf4de52ab69a0183))

## 0.7.0

### ✨ Minor Changes

- 工作台支持搜索和切换示例空间、临时新建空间、按节点浏览测试与复验流程。临时空间刷新或退出后清空。接入 LeiBox 官方源码的液态玻璃语言选择、WebGL 像素日夜开关与页面光带，保留原版材质与交互。新增共享弹层和多行文本框。 ([`98d8b93`](https://github.com/HuayanZhong/LLM-Agent-API-Test-Case-G-enerator/commit/98d8b93fe0f01839ca2c7656491616e229187b32))

### 🩹 Patch Changes

- 修复玻璃主题转场后 Shadow DOM 内的键盘焦点恢复，以及帧时间早于点击时间时火花绘制异常；增加浏览器交互回归并接入 CI。 ([`98d8b93`](https://github.com/HuayanZhong/LLM-Agent-API-Test-Case-G-enerator/commit/98d8b93fe0f01839ca2c7656491616e229187b32))

## 0.6.1

### 🩹 Patch Changes

- 提交后同步点击火花参数，避免并发渲染把未提交的配置传入动画引擎，并兼容新版 React Hooks 检查。 ([#54](https://github.com/HuayanZhong/LLM-Agent-API-Test-Case-G-enerator/pull/54))

## 0.6.0

### ✨ Minor Changes

- Storybook 接入 Vitest 浏览器组件测试（`test:storybook`），补齐全部组件 stories 与交互示例，并修复可访问性告警 ([`e8eae90`](https://github.com/HuayanZhong/LLM-Agent-API-Test-Case-G-enerator/commit/e8eae90524707818ea55192d33911627b3ee0e36))

## 0.5.0

No changes in this release.

## 0.4.1

No changes in this release.

## 0.4.0

No changes in this release.

## 0.3.0

### ✨ Minor Changes

- 桌面窗口头部改为 Windows WCO 透明标题栏，保留系统按钮并同步主题配色；前端全局组件按 `layout` / `controls` 分层，认证私有组件按 `brand` / `forms` / `fields` 分组。 ([`5e311ad`](https://github.com/HuayanZhong/LLM-Agent-API-Test-Case-G-enerator/commit/5e311add2b95cc78e843e597160a25676d4ce3d5))

## 0.2.0

No changes in this release.

## 0.1.0

### ✨ Minor Changes

- feat(frontend): 新增登录/注册界面与共享表单组件 ([`823b2ff`](https://github.com/HuayanZhong/LLM-Agent-API-Test-Case-G-enerator/commit/823b2ffbfda096637ac8dbde83b2134985d9c2a7))

## 0.0.1

### 🩹 Patch Changes

- 7f287c5: 初始化项目，完成骨架建设，测试版本号更迭功能
