# Tasks

## 1. 基线

- [x] 1.1 运行 `pnpm --filter frontend test`、`pnpm --filter @workspace/ui test`、`pnpm --filter frontend check-types` 并记录结果；确认 `apps/frontend/out/` 现有路由清单（根页、`/login/`、`/register/`、`/workspace/`、404 与 `_next/`）作为对比基线。

## 2. 共享原语与文案

- [x] 2.1 在仓库根执行 `pnpm dlx shadcn@latest add popover -c apps/frontend`，确认组件写入 `packages/ui/src/components/popover.tsx` 且未改动 `components.json` aliases；若组件含硬编码 px 或类型问题按 `packages/ui/AGENTS.md` 最小修复。
- [x] 2.2 新增 `packages/ui/stories/popover.stories.tsx`（默认、带标题与描述、打开/关闭与键盘操作 play）与 `packages/ui/__tests__/popover.test.tsx`（渲染、标题/描述、关闭）；运行 `pnpm --filter @workspace/ui test`（行覆盖率 ≥ 95%）与 `pnpm --filter @workspace/ui test:storybook` 通过。
- [x] 2.3 在 `packages/i18n/src/messages/zh-CN.json` 的 `workspace` 下新增工作台词条：导航标签与分组（概览、测试工作、接口与场景、测试流程、测试任务、测试报告、知识与依据、业务规则、正常现场、知识库、能力配置、智能体、工具集、待办、设置）、空间切换与搜索占位、示例空间名称与示例标注、占位页说明、工作台标题；在 `en-US.json` 补齐同键同占位符；运行 `pnpm --filter @workspace/i18n test` 与 `check-types` 通过。

## 3. 工作台数据模型与查询参数

- [x] 3.1 新建 `apps/frontend/src/features/workspace/lib/navigation.ts`：导出页面 ID 联合类型、`WORKSPACE_PAGES`（分组、顺序、lucide 图标、文案键）、`resolveWorkspaceQuery(searchParams)`（未知 `space`/`page` 回落首个示例空间与 `overview`）与 `buildWorkspaceHref(space, page)`；新建 `lib/sample-spaces.ts` 定义三个示例空间（ID 与名称键）与默认空间。feature 内部只用相对 import，不 import `features/auth`。
- [x] 3.2 在 `apps/frontend/__tests__/` 新增 `workspace-navigation.test.ts` 覆盖：页面顺序与分组、未知 `space` 与 `page` 回落、`buildWorkspaceHref` 输出；运行 `pnpm --filter frontend test` 通过。

## 4. 工作台外壳与顶栏

- [x] 4.1 把 `<AppTitlebar />` 从 `apps/frontend/src/app/layout.tsx` 移到 `apps/frontend/src/app/(auth)/layout.tsx`；更新 `auth-layout.test.tsx`（mock `AppTitlebar` 断言其出现）与 `app-titlebar.test.tsx` 相关断言；验证认证页行为不变。
- [x] 4.2 新建 `features/workspace/shell/workspace-topbar.tsx` 与 `space-switcher.tsx`：顶栏高度 `h-(--app-titlebar-height)`、整条 `[-webkit-app-region:drag]`、右侧 `pr-36` 留系统按钮位；左段宽 `w-58` 底色 `bg-sidebar` 放空间切换按钮（当前空间名 + ChevronsUpDown），右段 `bg-background` 放现有 `LocaleToggle` 与 `ThemeToggle`（`no-drag`）；Popover 内为搜索框（过滤示例空间）、空间列表（当前项 Check + `aria-current`）与示例数据标注。不显示产品名或自绘窗口按钮。
- [x] 4.3 新建 `features/workspace/shell/workspace-sidebar.tsx`：按 `WORKSPACE_PAGES` 渲染分组标题与导航按钮（选中态 `aria-current="page"`、`aria-label` 来自文案），导航列表区 `flex-1 min-h-0 overflow-y-auto`，底部固定区放设置、当前用户邮箱与退出登录（复用现有 `logoutState` 文案与禁用逻辑，退出失败显示本地化错误）。
- [x] 4.4 新建 `features/workspace/shell/placeholder-view.tsx` 与 `workspace-page.tsx`：占位页显示页面标题、当前空间名与占位说明；容器组合顶栏、侧栏与内容区，加载/失败态只显示顶栏 + 内容区状态（不显示导航），就绪态显示三区；切换空间或页面调用 `router.push(buildWorkspaceHref(...))`，选择空间后回到 `overview`。外层为 `flex h-svh flex-col`，内容区独立滚动。
- [x] 4.5 改写 `apps/frontend/src/app/workspace/page.tsx`：调用 `useSession()`，用 `<Suspense>` 包住读取 `useSearchParams` 的工作台容器，fallback 渲染顶栏与加载状态；保持会话门禁、401 回跳、临时故障重试与退出编排不变。
- [x] 4.6 按认证页“复验台账”语法落样式：页面标题 `font-title`、分组标题与眉标 `font-label tracking-widest`、状态与标识 `font-mono tracking-wider`、发丝线分隔、语义令牌与 `motion-safe` 动效；占位页按“眉标 + 发丝线 + 标题 + 说明 + 虚线占位框”结构渲染，不出现原始颜色类与产品名。
- [x] 4.7 更新 `apps/frontend/__tests__/workspace.test.tsx` 并新增导航/顶栏测试：会话三态（顶栏始终可见、导航仅就绪态出现、邮箱与退出在侧栏底部）、页面与空间切换的 `router.push` 参数、非法参数回落、选中态、占位页无虚构数据、示例标注、英文界面标签；运行 `pnpm --filter frontend test` 通过且行覆盖率 ≥ 95%。

## 5. 文档与规格同步

- [x] 5.1 更新 `apps/frontend/README.md` 与 `apps/frontend/AGENTS.md`：工作台目录（`features/workspace/{lib,shell}`）、顶栏归属（认证页 `AppTitlebar`、工作台顶栏）、示例空间与查询参数约定、`popover` 依赖；更新 `doc/ui-design.md`（工作台视觉与顶栏整合说明）、`doc/architecture/current.md`（工作台从占位卡片改为外壳与占位页）、`packages/ui/README.md`（组件清单补 popover）。
- [x] 5.2 新增 `.changeset/` 条目（`frontend`、`@workspace/ui`、`@workspace/i18n` 的 minor 摘要）；验证 `pnpm changeset:status` 可运行。

## 6. 集成验证

- [x] 6.1 运行 `pnpm --filter frontend check-types`、`pnpm --filter frontend test`、`pnpm --filter frontend lint`、`pnpm --filter frontend format`、`pnpm --filter frontend build`，全部退出 0；确认 `out/workspace/index.html` 生成且 `out/` 未新增动态路由目录。
- [x] 6.2 启动 `pnpm --filter frontend dev`（或预览 `out/`），在 1280×800 与 800×600 下验证：空间切换与页面切换更新查询参数、刷新恢复、深链直达、非法参数回落、导航在 600 高度可滚动且底部账号区可见、顶栏可拖拽（桌面壳中）且语言/主题入口不被系统按钮遮挡、明暗主题与英文界面正常；对照认证页检查标题/标签/等宽字体栈、发丝线与语义令牌风格一致，开启减少动态效果时无位移动效。
- [x] 6.3 运行 `pnpm knip`、`pnpm sherif`、`pnpm exec openspec validate --all --strict`，全部通过；确认没有新增运行时依赖（`popover` 仅用已有 `radix-ui` 与 `cn`）。

## 7. 外壳体验复核

- [x] 7.1 对照业务架构优化中英文占位说明和概览，区分用例生成、执行、判定、审核交付与正常现场复用，保留示例和未接入标注。
- [x] 7.2 复核小窗口深链、回退时的导航可见性，改善选中、焦点、空间筛选、加载和减少动效表现。
- [x] 7.3 在静态导出下验证明暗主题、中英文、键盘与页面切换，运行受影响包检查并同步说明。

## 8. 静态空间与测试路径

- [x] 8.1 顶栏显示语言名称与日月滑块，统一两个布局的主题同步、系统按钮留位和减少动效处理。
- [x] 8.2 在左上角提供临时新建空间表单，验证命名、切换、搜索、刷新回落与退出清理。
- [x] 8.3 在概览串联项目准备、用例、确认、执行、比对、审核、现场复用与复验，提供可交互的模块指引。
- [x] 8.4 验证静态导出、双语、主题、可访问性及桌面窗口，更新使用说明。

## 验证记录

- 前端 26 个测试文件、117 项测试通过，行覆盖率 97.64%；`@workspace/ui` 11 个文件、23 项测试通过（100% 行覆盖），`test:storybook` 12 个文件、36 项测试通过；`@workspace/i18n` 9 项测试通过。`check-types`、`lint`、`format`、`build` 全部退出 0。
- 切换页面时滚动条闪动：`slide-in-from-bottom-1` 把占位页内容下推 4px，使 `overflow-y-auto` 的内容区短暂多出 4px（实测 `main.scrollHeight` 764 → 760）。把动效移到内层、外层加 `overflow-clip` 后，切换全程 `main.scrollHeight === main.clientHeight`，并补回归测试。
- 切换页面时整体振动：`PlaceholderView` 上的 `key={`${space}:${page}`}` 让内容块每次切换都重新挂载并重播进入动效，整块内容下移 4px 再回落。去掉该 key，让动效只在外壳挂载时播一次；实测挂载时播放一次 `enter`，切换后无动画事件、顶栏/侧栏/内容块位置均不变化，并补“原地换文案不重挂载”回归测试。
- 静态导出生成 `out/workspace/index.html`，未新增动态路由目录；工作台预渲染 HTML 含顶栏与加载文案，登录页与注册页仍由 `AppTitlebar` 提供标题栏。
- 浏览器预览（`next dev` + 临时模拟 BFF，仅用于本地验收）：1280×800 与 800×600 下页面切换与空间切换更新 `space`/`page` 查询参数，刷新与深链恢复，非法参数回落 `orders` + `overview` 且不改写地址；800×600 下导航区可滚动（scrollHeight 529 / clientHeight 456），底部账号区可见；明暗主题、英文界面、减少动态效果（`animation-name: none`）与字体栈（`font-title` / `font-label` / `font-mono`）均符合预期。
- 打包版 Electron（`pnpm --filter desktop package` 后以远程调试启动）：`app://bundle/workspace/?space=users&page=flows` 深链正常渲染并恢复选中态；顶栏高 40、整条 `-webkit-app-region: drag`、控件区 `no-drag`，语言/主题控件位于右侧 `pr-36` 留位内侧；真实鼠标拖动顶栏空白移动窗口（dx=84、dy=42），点击空间切换按钮正常展开 Popover；主题切换后 `window.desktop` 桥存在且无报错。
- `pnpm knip`、`pnpm sherif`、`pnpm exec openspec validate --all --strict` 通过；未新增运行时依赖（shadcn CLI 追加的 `cn` 已回退，`popover` 只使用现有 `radix-ui` 与 `cn`）。

### 外壳体验复核

- 2026-12-19，前端 119 项测试通过，行覆盖率 97.73%，双语词条 9 项通过。两个包的类型、lint 和格式检查通过，静态构建仍只生成一个工作台路由。
- Playwright Chromium 加载实际静态导出，以本地模拟会话检查 12 个入口、空间筛选与回车、刷新与回退、非法参数、会话临时故障重试、中英文和明暗主题。减少动态效果下，空间弹层和语言菜单未触发进入动画。输入法组字期间的回车由组件测试覆盖。
- 原先 800×600 深链进入待办时当前项顶部在 525，导航可见区域止于 496。调整后待办在 450–478，导航区止于 502。高度进一步缩至 480 时当前项和底部账号仍可见。
- Electron 开发壳加载本次静态导出，使用模拟会话。在 1280×800 和 800×600 实测顶栏高 40，系统按钮留位 144，拖拽区与按钮分别为 drag 和 no-drag，空间、主题与页面切换可用。本轮未重新打包或连接真实认证服务。

### 静态空间与测试路径复核

- 2026-12-19，前端 122 项通过，行覆盖率 97.52%。共享 UI 23 项单测、38 项 Storybook 浏览器用例通过，双语词条 9 项通过。前端、共享 UI 和文案包的类型、Lint、格式检查通过，工作台仍为单一静态路由。多行说明使用 CLI 生成的 Textarea，沿用共享 UI 已有依赖。
- Chromium 加载静态导出，以模拟会话验证加号、搜索带入名称、连续创建、跨语言重名、取消、历史回退、切换语言、刷新失效和节点导航。独立预览另验展开复验说明。Electron 开发壳在两档窗口下验证标题栏留位、空间与主题切换。实际执行、持久化、跨窗口共享和真实认证不在本轮范围。

### 标题栏玻璃控件复核

- 语言按钮与弹层采用玻璃表面，主题改为像素日月与局部光带。未新增依赖。前端 122 项测试通过，行覆盖率 95.53%，Lint、格式和静态构建通过。
- Chromium 验证 320 窄屏弹层边界、连续切换清理、中英文、减少动态效果与深浅主题。Electron 开发壳验证 1280×800 和 800×600 的 40 高顶栏、144 系统按钮留位和控件可操作性。模拟会话验收，未重新打包。

### 原版提示词与源码接入复核

- 已读取像素开关、玻璃选择器和昼夜光带页面的复刻提示词，下载原版源码。两套来源、许可证及适配范围在共享 UI 对应目录 SOURCE.md。
- 静态构建和 122 项前端单测通过，行覆盖率 97.57%。UI 单测 23 项、Storybook 39 项通过。原版 WebGL 在 Chromium 验证为已启用，点击、拖拽、空格键、语言选择、Escape、减少动效和 320/390/800 宽度验证通过。
- Electron 开发壳在 1280×800 和 800×600 验证顶栏高 40、系统控件留位 144、主题与空间导航正常。独立 HTML 预览验证原版选择器、主题和静态新建空间。未重新打包，认证使用模拟响应。
- 上游内核的样式、类型兼容和测试边界均显式记录，未用简化 SVG 或 CSS 替换其核心运动与折射。

### 背景融合复核

- 修正像素着色器的整幅不透明场景底色，轨道外使用透明合成。语言控件去掉叠加白底，提供可选的标题栏反射参数，并在主题切换后重新初始化背景采样。
- 登录页和工作台分别核对深浅主题。Chromium 继续验证 WebGL、拖拽、键盘、减少动效及 320/390/800 宽度，前端回归测试和构建通过。具体上游改动记录在 SOURCE.md。

### 像素开关灰色外沿修正

- 用户截图中的厚灰圈来自着色器的轨道灰底、内壁暗化和投影。浅色轨道调整为接近页面的低覆盖度，滑块保留原版像素、折射与光带；Canvas 2D 回退同样减弱轨道。
- 用三倍像素密度实际截图检查深浅两种状态，灰色凹槽已淡化为透明轨道。浏览器继续验证点击、拖拽、键盘、减少动态效果与窄屏。

## Workflow follow-up

### 评审修复与自动化回归

- [x] 页面光带保存 Shadow DOM 内的实际焦点，支持转场后连续键盘切换。
- [x] 点击火花对负的帧时间差按零处理，避免 Canvas 负半径异常和画布滞留。
- [x] 为连续键盘操作、语言选择、WebGL 回退、卸载释放和重新挂载补真实浏览器断言；火花时序回归验证修复前失败、修复后通过。
- [x] 弹层交互测试等待实际展开动画完成后再关闭，保留关闭和焦点断言，不依赖重试。
- [x] Test 工作流增加独立的 Storybook 浏览器测试 job，根单元测试范围不变。

远端 job 在提交并推送后执行；本地按相同的浏览器测试入口验收。

本轮 43 项 Storybook 浏览器测试、全量单元测试、构建、UI 类型/Lint/格式检查、Knip、Sherif 和 OpenSpec strict 校验通过。实际静态导出在正常 WebGL、禁用 WebGL 与减少动态效果三种条件下验证连续空格切换、焦点保持及无页面异常；另验原有拖拽、语言选择与 320/390/800 宽度。测试浏览器启用 SwiftShader，以覆盖没有独立显卡的 CI 环境。

### Git 改动审查与回归修正

- [x] 测试路径改用内容容器宽度决定列数；保留展开侧栏，320/390 窄屏不再挤压固定尺寸节点。
- [x] 根 Toaster 的移动端偏移与桌面共用标题栏高度，提示不遮挡语言和主题控件。
- [x] 新建空间名称输入法回车不隐式提交；补充单元用例和浏览器合成组字事件验证，普通回车仍正常创建。
- [x] 构建后补齐 Next 16.5.3 在 Windows 上嵌套导出的 RSC 段文件名；保留原文件并检测冲突，浏览器和 Electron 生产协议均无预取 404。
- [x] 简化重复的导航文案联合类型和页面项类型，从文案目录与页面清单推导，保持严格检查；提示偏移共用一份配置。

验收：前端 125 项单测通过，行覆盖率 97.58%；根测试 8 个任务、43 项 Storybook 浏览器测试、全量类型/Lint/格式、根格式、Knip、Sherif、Changeset 检查和 17 项 OpenSpec strict 校验通过。前端与桌面渲染产物构建成功。生产静态页面重新验证登录/注册/会话/空间/主题共 39 项检查，Electron 生产协议装配 6 项检查；另覆盖中英文、深浅主题、320/390/800/1280 宽度的 16 组节点布局及移动提示位置。认证成功和错误分支使用模拟响应，未重新投递邮件或生成安装包。

- 评审与验证完成后归档本变更。
- 归档后更新 `doc/ui-design.md` 中的工作台规格链接，并确认 `workspace-shell` 主规格已创建，`ui-localization` 主规格已合并本变更的 2 条 MODIFIED requirement。
