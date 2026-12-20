# Design

## Context

见 proposal.md 的 Why。当前约束：

- `/workspace/` 是单个静态路由（`output: "export"`、`trailingSlash: true`），`app/workspace/page.tsx` 通过 `features/auth/hooks/use-session.ts` 做会话门禁，渲染加载/失败/就绪三态。Electron 的 `app://` 协议按 pathname 解析文件，忽略查询参数。
- 根布局 `app/layout.tsx` 全局挂载 `AppTitlebar`（`fixed` 透明覆盖层，高 `--app-titlebar-height`=40px，整条可拖拽，右侧 `pr-36` 留系统按钮位，内含语言与主题切换），以及 `ClickSparkLayer` 与 `Toaster`。
- 分层守卫 `layer-boundaries.test.ts` 要求 `app → features → shared`、feature 内相对 import、feature 之间不能互相引用。`features/workspace` 不能 import `features/auth` 的 `useSession`，也不能 import `features/auth` 的 `ProductMark` 等。
- `packages/ui` 目前没有 `popover`；`radix-ui` 依赖已含 `Popover`。`story-coverage.test.ts` 要求每个新组件有同名 story，`packages/ui` 的 95% 行覆盖率包含新组件源码。
- 文案只能来自 `@workspace/i18n`；`no-hardcoded-copy` 与 `no-arbitrary-px` 扫描 `src/`。

## Goals / Non-Goals

**Goals:**

- 用真实壳（顶栏 + 左侧导航 + 独立滚动内容区）替换 `/workspace/` 占位卡片，所有导航项都有占位页。
- 顶部操作重新融入：工作台顶栏承担窗口标题栏区域，语言/主题入口并入顶栏右侧；认证页保持现有全局标题栏行为。
- 空间与页面状态写入查询参数，刷新与深链可恢复，静态导出与 Electron 兼容。
- 空间切换使用前端示例数据并在界面标注示例；不请求不存在的接口。

**Non-Goals:**

- 不实现任何业务页面、空间 CRUD 接口、后端契约或状态持久化（仅模拟临时新建，不做重命名或删除）。
- 不改 BFF、Backend、桌面壳、环境变量、`next.config.ts` 与静态导出路径。
- 不引入 React Flow 或图谱业务能力。原版选择器所需的 UI SDK 依赖按 catalog 管理。
- 不改 `LocaleProvider` 的路由标题映射与 `useSession` 行为。
- 不做移动端适配（桌面端优先）。

## Decisions

### 1. 工作台作为 `features/workspace` 垂直切片，会话门禁留在 app 层

`app/workspace/page.tsx` 保持薄装配：调用 `useSession()`，把 `view`、`logoutState`、`retry`、`logout` 作为 props 传给 `features/workspace/shell/workspace-page.tsx`，并用 `<Suspense>` 包住读取查询参数的部分。这样既满足 `features/workspace` 不能 import `features/auth` 的分层规则，也保留现有会话门禁与退出逻辑。

目录（按“页面/流程”规则细化，不按视觉角色）：

```text
features/workspace/
├── lib/
│   ├── navigation.ts        # 页面 ID、分组、图标、文案键；查询参数解析与回落
│   └── sample-spaces.ts     # 示例空间 ID、名称键与临时空间类型
└── shell/
    ├── workspace-page.tsx   # 容器：组合顶栏、导航、占位页与会话状态
    ├── workspace-topbar.tsx # 顶栏：拖拽区、空间切换、语言/主题
    ├── space-switcher.tsx   # Popover 空间列表：搜索、选中、示例标注
    ├── create-space-form.tsx # 临时空间名称与说明
    ├── test-path.tsx        # 步骤说明、关联导航与复验分支
    ├── workspace-sidebar.tsx# 左侧导航：分组、选中态、底部账号区
    └── placeholder-view.tsx # 通用占位页与加载/失败状态视图
```

页面标题、导航标签、分组标题、示例标注等文案全部进 `packages/i18n` 的 `workspace.*` 命名空间；示例空间名称也是文案键，不在代码里写中文或英文名字。

### 2. 顶栏接管工作台标题栏区域；`AppTitlebar` 移入 `(auth)` 布局

原型里自绘的假标题栏（产品名、主题图标、`— □ ×`）与 Windows 的真实窗口按钮和现有 `AppTitlebar` 冲突，因此不复用。做法：

- 把 `<AppTitlebar />` 从根布局移到 `app/(auth)/layout.tsx`，认证页行为不变；根布局保留 Provider、`ClickSparkLayer`、`Toaster`。
- `features/workspace/shell/workspace-topbar.tsx` 渲染高度 `h-(--app-titlebar-height)` 的顶栏，整条 `[-webkit-app-region:drag]`，Windows 桌面右侧由共享控件以 `mr-36` 留位，浏览器用 `mr-3`。顶栏分两段：左段宽度与侧栏一致（`w-58`，默认字号下 232px）放空间切换按钮，底色 `bg-sidebar`；右段 `bg-background` 放语言与主题入口。所有可交互控件 `[-webkit-app-region:no-drag]`，复用现有 `LocaleToggle`、`ThemeToggle` 组件。
- 顶栏属于正常文档流（`h-svh flex flex-col`），不采用覆盖层，避免侧栏背景与顶栏之间出现接缝。
- 会话确认中与确认失败时同样渲染顶栏（语言/主题入口保持可用），内容区显示加载或错误重试；导航栏此时不渲染。

考虑过的替代：在 `AppTitlebar` 里按 pathname 隐藏工作台路由。能少改一处布局，但把“全局标题栏”和路由耦合在一起，且工作台仍需另写一份带空间切换的顶栏；采用移入认证布局的方案，职责更清楚。

### 3. 查询参数状态：`useSearchParams` + `router.push`，非法值渲染回落不重写地址

- 读取：`useSearchParams()` 读取 `space` 与 `page`。静态导出构建要求调用它的客户端组件位于 `<Suspense>` 下，否则 `next build` 失败；`app/workspace/page.tsx` 用 `<Suspense fallback={<WorkspaceStatus … />}>` 包裹，fallback 渲染顶栏与加载状态，与首屏会话确认态一致。
- 写入：切换页面或空间时用 `router.push(buildWorkspaceHref(space, page))`，同路由仅查询参数变化，不整页刷新，浏览器前进/后退可用。`space` 为示例或临时空间 ID，`page` 为页面 ID。切到其他空间后 `page` 回到 `overview`。
- 回落：`space` 不在当前空间集合时回落到第一个示例空间，失效的临时空间同时回到概览并提示；`page` 不在页面 ID 集合时回落到 `overview`。回落只在渲染时解析，不主动改写地址栏，避免额外的 effect 与历史记录项；用户下一次导航自然写出合法参数。
- 不使用动态路由段（`/workspace/[space]`）与 `generateStaticParams`，因为空间是运行时数据且当前为示例。Electron `app://` 只解析 pathname，查询参数不影响文件查找。

风险：若 `router.push` 同路由查询更新在静态导出下表现异常，改用 `history.pushState`（Next 会同步 `useSearchParams`）并保留同一解析函数；任务中在 `next dev` 与打包产物里各验证一次。

### 4. 导航模型由数据驱动，占位页统一渲染

`lib/navigation.ts` 导出 `WORKSPACE_PAGES`：每项含 `id`、`labelKey`、图标（lucide-react）、所属分组。顺序与分组：`overview`（无标题）；`测试工作`：`interfaces`、`flows`、`tasks`、`reports`；`知识与依据`：`rules`、`scenes`、`knowledge`；`能力配置`：`agents`、`toolkit`；分隔线后的 `inbox`；底部固定的 `settings`。侧栏与占位页标题都从同一份数据取，避免两处维护。

占位页 `placeholder-view.tsx` 显示页面标题、当前示例空间、页面用途与未接入提示。概览用静态说明串起测试步骤和两种结果去向。各页结合业务说明输入、确认点或产物，不渲染虚构的任务、用例、计数或业务按钮。导航按钮提供图标、`aria-current="page"` 选中态与键盘焦点。打开深链或在历史记录中切页时，让当前项在导航滚动区内可见。

### 5. 空间切换使用 Popover + 现有 Input，新增 `popover` 原语

空间切换按钮点击后展开 Popover：顶部搜索输入框过滤示例空间和临时空间，列表每项为按钮（名称 + 当前项 Check 图标 + `aria-current="true"`），底部固定新建入口和数据说明。不引入 `command` / `dialog` 等额外组件。

`popover` 通过 `pnpm dlx shadcn@latest add popover -c apps/frontend` 安装到 `packages/ui/src/components/popover.tsx`，按仓库约定补 `packages/ui/stories/popover.stories.tsx`（含打开/关闭/键盘 play 与 docs 描述）与 `packages/ui/__tests__/popover.test.tsx`（覆盖渲染、标题/描述、关闭，保证 95% 行覆盖率）。若 CLI 生成的组件含 px 或需 `"use client"` 修复，按 `packages/ui/AGENTS.md` 的最小改动原则处理并在任务中记录。

### 6. 示例空间与默认值

`lib/sample-spaces.ts` 定义三个示例空间：`orders`（订单系统）、`users`（用户中心）、`payments`（支付网关），名称取 `workspace.spaces.items.<id>`。默认空间为第一个；不读写本地存储（与“记住邮箱/语言偏好”无关），刷新恢复完全依赖查询参数。

用户确认先做静态预览。临时空间数组只归属于已登录的工作台组件，不进浏览器存储、会话接口或日志。名称去除首尾空格后为 1–40 字符，说明可空，最多 160 字符。按规范化文本忽略大小写判重，包含内置示例的两种译名。查询参数仅用随机临时 ID，在当前窗口内支持历史跳转。重载后临时 ID 失效，需说明原因再展示示例。

### 7. 视觉风格沿用认证页的“复验台账”语言

不另起一套后台管理风格（彩色徽标、卡片堆叠、粗体大标题），沿用 `doc/ui-design.md` 与 `login-brand-panel.tsx` 已确立的语法：

- 页面标题用 `font-title`（等线 Light），与登录/注册标题同一字号档（`text-2xl sm:text-3xl`）；占位说明与次要文字用 `text-muted-foreground`。
- 分组标题、空间切换里的示例标注等结构性标签用 `font-label`（Bahnschrift）+ `tracking-widest` + `text-xs`，对应认证页的眉标；计数与编号用 `tabular-nums`。
- 状态、版本、占位页里的页面 ID 用 `font-mono`（Cascadia Mono）+ `tracking-wider`，与品牌栏的右侧状态列一致。
- 导航分组之间用发丝线（`h-px bg-sidebar-border` 或 `border-border`）分隔，选中项用 `sidebar-accent` 底色与字重，不用彩色胶囊；`--destructive` 只留给退出失败等错误文字。
- 所有颜色走语义令牌（`bg-sidebar`、`bg-background`、`text-foreground`、`text-muted-foreground`、`border-border`、`ring-foreground/10`），不写 `bg-blue-500` 之类原始色。
- 内容区进入用现有动效约定 `motion-safe:animate-in motion-safe:slide-in-from-bottom-1 motion-safe:duration-200 motion-safe:ease-out`，只在外壳挂载时播一次；切换页面或空间时原地换文案，不按页面加 `key` 重挂载（否则整块内容下移 4px 再回落，看起来像整体振动）。进入动效会下推 4px，内容外层必须用 `overflow-clip` 收住，否则滚动容器会短暂多出 4px 而闪出滚动条。全局点击火花由根布局提供，工作台不再接自己的动效。
- 空间切换按钮用叠层图形表示空间，旁边固定加号。共享的语言菜单和日月滑块在窗口控件之前显示，局部动效遵循减少动态效果偏好。

保留台账页头，用本地化的未接入状态替代内部页面 ID。概览将登录页的四步展开为准备、生成、确认、执行、比对、审核，提供复核与重放的回路，区分报告交付和正常现场复用。步骤只导航到已有模块，不代表任务运行状态。其余页面用简短说明区分相近的概念，例如可复用的测试流程与一次测试任务。切换时内容滚回页首，焦点保留在操作入口。空间搜索保留可见焦点，收起动画结束前保持筛选结果，避免弹层先变高再消失。

### 8. 测试与验证策略

- 更新 `apps/frontend/__tests__/workspace.test.tsx`：保留现有会话门禁断言（无会话回跳、401 清除、临时故障重试、退出失败重试），新增顶栏在加载/失败/就绪三态可见、导航只在就绪时出现、邮箱与退出位于侧栏底部。
- 新增工作台导航测试：页面切换与空间切换调用 `router.push` 的 URL、非法参数回落、选中态 `aria-current`、占位页无虚构数据、示例标注可见、英文界面标签。
- 更新 `auth-layout.test.tsx`：mock `AppTitlebar` 后断言认证布局包含它。
- `pnpm --filter frontend test` 行覆盖率 ≥ 95%；`pnpm --filter @workspace/ui test` 与 `test:storybook` 通过；`check-types`、`lint`、`format`、`build` 退出 0，确认 `out/workspace/index.html` 生成且未新增路由目录。
- 文档：`apps/frontend/README.md`、`apps/frontend/AGENTS.md`、`doc/ui-design.md`、`doc/architecture/current.md`、`packages/ui/README.md` 同步工作台壳、顶栏归属、示例空间与 popover。

## Risks / Trade-offs

- [静态导出下 `useSearchParams` 需要 Suspense，预渲染 HTML 是 fallback] → fallback 与会话确认态一致（顶栏 + 加载文案），hydration 后立即恢复真实页面；构建任务中确认 `out/workspace/index.html` 正常生成。
- [同路由查询参数导航在静态导出下可能不触发重渲染] → 任务中在 `next dev` 与 `out/` 预览各验证一次；必要时改用 `history.pushState`，解析函数不变。
- [800×600 下 11 个导航项加底部账号区超出视口] → 导航列表 `flex-1 min-h-0 overflow-y-auto`，底部区 `shrink-0`，行高保持紧凑（约 2rem），任务中按 800×600 验证底部不遮挡。
- [新组件拉低 `@workspace/ui` 覆盖率] → 同步补 `popover` 单测与 story，`test` 与 `test:storybook` 均运行。
- [顶栏与系统按钮重叠] → Windows 顶栏右侧由共享控件以 `mr-36` 留位，语言/主题控件放在留位内侧，与 `AppTitlebar` 同一布局约定。
- [工作台不再有产品名] → 顶栏只显示当前空间与切换入口；产品标识仍出现在认证页与窗口标题中，符合“不显示标题文字”的桌面壳约定。


### 标题栏采用官方原版渲染器

用户要求按 LeiBox 每个组件的提示词与完整源码接入。使用官方 CLI 注册表的液态玻璃选择器与主题转场内核，以及页面下载的 PixelToggle React 包。源码放入共享 UI，保留原版许可证、弹簧、色板及着色器。标题栏仅适配场景留白和容器尺寸，声音关闭，文案与 next-themes 在应用侧桥接。与上游的差异详见两个 SOURCE.md。

新增 @ui-sdk/core 和 @ui-sdk/react 0.1.0-beta.13，由 frontend catalog 锁定。CLI 附带的 Hugeicons 示例包装器未被使用，未保留图标依赖。上游渲染文件保留原格式、索引假设与备用导出，显式排除静态风格和 jsdom 行覆盖率检查，实际材质与生命周期走浏览器验收。
