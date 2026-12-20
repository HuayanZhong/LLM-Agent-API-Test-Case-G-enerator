# @workspace/i18n

## 0.7.1

### 🩹 Patch Changes

- 修复未知地址与根跳转页缺少标题栏拖拽区、404 页缺少语言与主题入口的问题，新增中英文 404 页面文案；把像素主题开关的标题栏缩放改为 `mountPixelToggle` 选项，使 CSS、着色器与拖拽换算使用同一比例；修复光带懒加载期间连续切换被旧提交覆盖的问题。玻璃选择器移除 `ts-nocheck` 并同步来源与许可说明。 ([`0351d17`](https://github.com/HuayanZhong/LLM-Agent-API-Test-Case-G-enerator/commit/0351d1701708ead50c47e9e3bf4de52ab69a0183))

## 0.7.0

### ✨ Minor Changes

- 工作台支持搜索和切换示例空间、临时新建空间、按节点浏览测试与复验流程。临时空间刷新或退出后清空。接入 LeiBox 官方源码的液态玻璃语言选择、WebGL 像素日夜开关与页面光带，保留原版材质与交互。新增共享弹层和多行文本框。 ([`98d8b93`](https://github.com/HuayanZhong/LLM-Agent-API-Test-Case-G-enerator/commit/98d8b93fe0f01839ca2c7656491616e229187b32))

## 0.6.1

No changes in this release.

## 0.6.0

No changes in this release.

## 0.5.0

No changes in this release.

## 0.4.1

### 🩹 Patch Changes

- 已确认邮箱重复注册返回 409 并引导登录；注册页新增对应提示，重发接口保持不暴露账号状态。 ([`683fceb`](https://github.com/HuayanZhong/LLM-Agent-API-Test-Case-G-enerator/commit/683fcebc4636f95467ab1f1c69d5b33093f7520a))

## 0.4.0

### ✨ Minor Changes

- 通过 BFF 接入邮箱登录、工作台会话恢复和退出，并提供中英双语的认证失败提示。 ([`ba908d7`](https://github.com/HuayanZhong/LLM-Agent-API-Test-Case-G-enerator/commit/ba908d7d85722344026702f2286bca5631ef3010))
- 接入 Supabase 邮箱验证码注册，支持申请、重发、校验和验证后登录。 ([`ba908d7`](https://github.com/HuayanZhong/LLM-Agent-API-Test-Case-G-enerator/commit/ba908d7d85722344026702f2286bca5631ef3010))

## 0.3.0

No changes in this release.

## 0.2.0

### ✨ Minor Changes

- feat(i18n): 前端接入中英双语切换，文案目录与语言配置放入共享 `@workspace/i18n` 包 ([`ec51b74`](https://github.com/HuayanZhong/LLM-Agent-API-Test-Case-G-enerator/commit/ec51b74cb8008904375c202e4d2bfcda6e3efb89))
