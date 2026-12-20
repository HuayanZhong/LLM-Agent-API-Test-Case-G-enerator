# Proposal

## Why

前端已完成登录、注册、会话恢复与退出，但 `/workspace/` 仍只是“邮箱 + 退出”的占位卡片，没有工作台结构，后续业务页面无处安放。用户已确认工作台采用“空间即项目”的形态：进入工作台后看到顶部栏与左侧分组导航，空间在顶栏切换，各业务页面先以占位页承接。同时原型中的顶部是一条自绘假标题栏（产品名、主题图标、伪造窗口按钮），与桌面壳的真实窗口控制冲突，需要把语言、主题等顶部操作重新整合进工作台顶栏。

## What Changes

- **工作台外壳**：`/workspace/` 会话确认后渲染“顶部栏 + 左侧展开式导航栏 + 独立滚动内容区”。导航按业务分组：概览；测试工作（接口与场景、测试流程、测试任务、测试报告）；知识与依据（业务规则、正常现场、知识库）；能力配置（智能体、工具集）；分隔线后的待办；底部固定的设置与账号区（当前邮箱 + 退出登录）。
- **空间切换与静态新建**：左上角提供空间搜索、切换与新增入口。用户填写名称与可选说明，校验名称后进入新空间概览。临时空间仅在当前工作台挂载期间可用，刷新或退出后清空。保留并区分内置示例，不调用项目接口。
- **业务引导**：概览展示准备、生成、确认、执行、判定、审核与复验的关系，提供到已有模块的导航。各页标明预览范围，不展示虚构任务、统计或不可用的业务操作。
- **视觉反馈**：右上角语言菜单与日月滑块共用标题栏控件，按宿主留位。用局部动效和可探索的步骤说明呈现业务路径，尊重减少动态效果偏好。
- **导航状态写入 URL**：当前空间与页面写入 `/workspace/` 的查询参数（`space`、`page`），内置示例刷新与直接访问可恢复，临时空间失效后回到默认示例概览；不引入动态路由段，保持静态导出与 Electron `app://` 兼容。
- **顶部操作重新整合**：工作台路由由顶栏承担窗口标题栏区域（高度与 `--app-titlebar-height` 一致、可拖拽、右侧为系统按钮留位）；语言与主题入口并入顶栏右侧、系统按钮左侧；工作台不再叠加独立的全局标题栏入口，也不显示产品名或伪造窗口按钮。认证页继续使用现有 `AppTitlebar`。
- **配套**：通过 shadcn CLI 新增 `popover` 与 `textarea` 原语（含 story）；新增 `workspace` 相关中英词条；更新前端测试、源码扫描约束与文档；按仓库约定补 changeset。
- **不变**：认证流程、会话语义、静态导出路径（`out/login/index.html`、`out/register/index.html`、`out/workspace/index.html`）、BFF/Backend 与桌面壳代码不变；标题栏原版玻璃选择器新增 UI SDK 依赖，版本集中在 frontend catalog。

## Capabilities

### New Capabilities

- `workspace-shell`：工作台外壳的布局区域、空间切换、分组导航、占位页、查询参数状态、顶栏与窗口控制整合、会话门禁与退出、文案/主题/可访问性。

### Modified Capabilities

- `ui-localization`：语言与主题入口的位置从“全局窗口标题栏”扩展为“窗口标题栏区域”——认证页由全局标题栏提供，工作台会话确认后由工作台顶栏提供；同步修改可访问性要求中的入口位置表述。

## Impact

- `apps/frontend/src/app/workspace/page.tsx`、`apps/frontend/src/app/layout.tsx` 与 `apps/frontend/src/app/(auth)/layout.tsx`（全局标题栏移入认证布局）、新增 `apps/frontend/src/features/workspace/`（`shell/` 与 `lib/`）。
- `packages/ui/src/components/popover.tsx`、`packages/ui/stories/popover.stories.tsx`、`packages/ui/src/components/textarea.tsx`、`packages/ui/stories/textarea.stories.tsx`、`packages/ui/vitest.config.ts`、`packages/ui/src/styles/globals.css`（如新增侧栏宽度变量）。
- `packages/i18n/src/messages/{zh-CN,en-US}.json`。
- `apps/frontend/__tests__/`（工作台、标题栏、边界与文案相关测试）、`apps/frontend/README.md`、`apps/frontend/AGENTS.md`、`doc/ui-design.md`、`doc/architecture/current.md`、`packages/ui/README.md`、`.changeset/`。
- 不涉及 BFF、Backend、桌面壳、环境变量与静态导出配置。
