# frontend-components Specification

## Purpose

明确前端目录的分层与依赖方向：`app/` 只做路由装配，业务域按 `features/<domain>` 聚合，共享层按职责分为 `components/`、`providers/`、`config/`、`lib/`、`hooks/` 与 `types/`；依赖只能从 app 流向 features，再流向共享层，不允许反向或跨 feature 深层依赖。该能力只约束代码组织，不改变用户可见行为。

## Requirements

### Requirement: 全局组件平铺与 Provider 边界

`apps/frontend/src/components` SHALL 平铺存放跨 feature 复用的 app 级 UI（窗口 chrome、主题与语言切换控件、全站特效包装等），在出现明确复用或规模需要前 MUST NOT 再按 `layout/`、`controls/` 等角色建子目录。全局上下文 Provider MUST 放在 `apps/frontend/src/providers/`，该目录只放提供 React context 或包装第三方上下文 Provider 的模块；不提供上下文的渲染适配器 MUST 放在 `src/components/`。`components/` MAY 依赖 `providers/` 的共享上下文 hook；`providers/` MUST NOT import `components/`、`features/` 或 `app/`。全局目录 MUST NOT 放置页面专属业务组件。

#### Scenario: 新增全局组件平铺放置

- **WHEN** 新增窗口 chrome、主题/语言切换控件或全站特效包装
- **THEN** 文件直接放在 `src/components/`，不再新开角色子目录

#### Scenario: 新增上下文 Provider

- **WHEN** 新增包裹根布局、提供或包装 React context 的 Provider
- **THEN** 文件放在 `src/providers/`，不放 `src/components/` 或 `app/`

#### Scenario: 非上下文包装器不进入 providers

- **WHEN** 某个根布局包装器只做参数、颜色或渲染适配，不提供 React context
- **THEN** 它放在 `src/components/`（如 `click-spark-layer.tsx`），不放在 `src/providers/`

#### Scenario: 依赖方向不被反转

- **WHEN** 检查 `src/components/` 与 `src/providers/` 的 import
- **THEN** `components/` 可依赖 `providers/` 的共享上下文 hook，`providers/` 不 import `components/`、`features/` 或 `app/`，两者与 `features/`、`app/` 不形成循环

#### Scenario: 页面专属组件不进入全局目录

- **WHEN** 组件只在某个 feature 或认证流程内使用
- **THEN** 它留在对应 feature 的组件目录，不提升到 `src/components/`

### Requirement: 认证组件平铺归域

`apps/frontend/src/features/auth/components` SHALL 平铺存放认证专属组件（品牌栏、产品标识、扫描背景、登录与注册表单、邮箱/密码/验证码字段），文件名 MUST 自描述；在规模或复用需要前 MUST NOT 再按 `brand/`、`forms/`、`fields/` 等角色建子目录。同一 feature 内的文件之间 MUST 使用相对 import（含 `api/`、`hooks/`、`lib/`），相对路径 MUST NOT 越出该 feature 根目录。MUST NOT 把认证组件移回 `app/(auth)/_components`、全局 `components/` 或 `packages/ui`。

#### Scenario: 新增认证组件平铺放置

- **WHEN** 新增登录品牌栏、产品标识、扫描背景、表单或输入字段
- **THEN** 文件直接放在 `features/auth/components/`，不新建角色子目录

#### Scenario: feature 内部引用使用相对路径

- **WHEN** 表单引用同域字段、hook、校验或认证 API
- **THEN** 使用 `./字段文件` 或 `../hooks/*`、`../lib/*`、`../api/*` 等相对 import，不混用 `@/features/auth/*` 别名，相对路径不越出 `features/auth/`

#### Scenario: 路由私有边界

- **WHEN** 检查 `app/(auth)`、全局 `components/` 与 `packages/ui` 的导出
- **THEN** 认证专属的表单、字段或品牌组件只出现在 `features/auth/components/`，不回流到路由私有目录或共享包

### Requirement: 共享 UI 组件保持 CLI 边界

`packages/ui/src/components` SHALL 保持 shadcn CLI 落盘的平铺结构与现有 `./components/*` exports；本次组件重排 MUST NOT 手工搬动该目录，MUST NOT 把应用专属组件移入，也 MUST NOT 修改 `components.json` 的 aliases。

#### Scenario: CLI 安装路径不变

- **WHEN** 在仓库根执行 `pnpm dlx shadcn@latest add <component> -c apps/frontend`
- **THEN** 组件仍写入 `packages/ui/src/components/`，前端仍通过 `@workspace/ui/components/*` 引用

#### Scenario: 共享目录不被重排

- **WHEN** 检查 `packages/ui/src/components/`
- **THEN** 目录保持平铺，不新增 primitives / input / feedback / effects 等子目录

### Requirement: 目录重排不改变行为

目录重排 MUST NOT 改变 URL、静态导出产物路径、`app://` 入口、认证行为、组件行为或文案键；现有测试、源码扫描与构建 MUST 继续通过。

#### Scenario: 构建产物不变

- **WHEN** 执行前端静态导出构建
- **THEN** `out/login/index.html`、`out/register/index.html`、`out/workspace/index.html` 等路径与重排前一致

#### Scenario: 扫描测试覆盖新目录

- **WHEN** 运行 `no-arbitrary-px` 与 `no-hardcoded-copy` 测试
- **THEN** 扫描递归覆盖 `app/`、`features/`、`providers/`、`components/`、`config/`、`lib/`，并照常拦截违规

#### Scenario: 行为测试保持通过

- **WHEN** 运行前端与桌面壳测试
- **THEN** 登录、注册、会话恢复、退出、语言、主题与窗口行为断言在更新 import 后继续通过

### Requirement: 业务域按 feature 聚合

`apps/frontend/src/app` SHALL 只放路由装配：`page.tsx`、`layout.tsx`、`metadata` 与极薄组合；MUST NOT 在 `app/` 内放置领域状态机、请求编排或可复用的业务组件。业务域 MUST 放在 `src/features/<domain>/`，按需使用 `api/`、`components/`、`hooks/`、`lib/`、`types/`、`stores/` 子目录；同一域的实现 MUST 只有一个归属。

#### Scenario: 新业务域有固定落点

- **WHEN** 新增用例生成、执行、报告或知识库业务域
- **THEN** 它放在 `src/features/<domain>/`，并按需创建 `api/`、`components/`、`hooks/`、`lib/` 等子目录，而不是散在 `app/<route>/_components`、全局 `components/` 或 `lib/`

#### Scenario: app 页面不再承载领域逻辑

- **WHEN** 检查 `src/app/**/page.tsx` 与 `layout.tsx`
- **THEN** 页面只做 metadata、路由参数与会话/数据入口的薄组合，领域状态机与请求编排位于对应 feature 的 hooks 或 services

#### Scenario: 认证域只有一个归属

- **WHEN** 检查登录、注册、会话恢复与退出相关文件
- **THEN** 请求、组件、hook、校验、常量都在 `src/features/auth/` 的对应子目录，`app/(auth)` 只保留页面与布局装配

### Requirement: 组件按引用范围放置

`apps/frontend/src` 的组件 SHALL 按引用范围决定落点：仅单个页面或流程使用的容器与组件 MUST 放在 `features/<domain>/<页面或流程>/`，`app/` 路由页 MUST 只做装配；同域多个页面共用的组件 MUST 留在 `features/<domain>/components/`；跨域或根布局共用的组件 MUST 提升到 `src/components/`；无业务 UI 原语 MUST 留在 `packages/ui/`。

#### Scenario: 页面私有组件就近放置

- **WHEN** 某个页面或流程新增仅该页面使用的容器与组件
- **THEN** 它们放在 `features/<domain>/<页面或流程>/`，对应的 `app/` 路由页只导入页面容器并做装配

#### Scenario: 共用组件按范围提升

- **WHEN** 组件被同一域多个页面共用，或被跨域与根布局共用
- **THEN** 前者留在 `features/<domain>/components/`，后者提升到 `src/components/`

### Requirement: 目录细化按页面与流程

`features/<domain>/components/`、`src/components/` 等目录在文件增多时 SHALL 按页面、流程或子域向下细化，MUST NOT 按 `brand/`、`fields/`、`forms/`、`layout/`、`controls/` 等视觉角色建子目录。单个组件目录超过约 7–10 个文件或出现第二个独立页面/流程时 MUST 拆分。

#### Scenario: 规模未到保持平铺

- **WHEN** 组件目录文件数未达到约 7–10 个且没有第二个独立页面/流程
- **THEN** 组件保持平铺，不预先创建角色子目录

#### Scenario: 规模触发按页面或流程拆分

- **WHEN** 某个组件目录超过约 7–10 个文件或出现第二个独立页面/流程
- **THEN** 新建的页面容器与私有组件放入以页面或流程命名的子目录（如 `features/cases/case-list/`），不按 `brand`、`fields`、`forms`、`layout`、`controls` 等角色命名

### Requirement: 共享层与依赖方向

`apps/frontend/src` SHALL 提供共享层：`components/`（跨 feature UI）、`providers/`（全局上下文）、`config/`（构建期配置）、`lib/`（跨 feature 纯逻辑与预配置客户端）、`hooks/`（跨 feature hooks，按需创建）、`types/`（全局类型声明）。依赖方向 MUST 为 `app → features → shared`；`features` MUST NOT import `app`；`shared` MUST NOT import `features` 或 `app`；`features` 之间默认 MUST NOT 互相 import，需要组合时在 `app/` 层完成。上述依赖方向 MUST 由 `apps/frontend/__tests__/layer-boundaries.test.ts` 自动检查。

#### Scenario: 依赖方向检查

- **WHEN** 检查 `src/features` 对 `src/app`、`src/components`、`src/providers`、`src/config`、`src/lib`、`src/types` 的 import
- **THEN** 不存在 `features → app`、`shared → features` 或 `shared → app` 的反向边

#### Scenario: 自动边界检查

- **WHEN** 运行 `pnpm --filter frontend test`
- **THEN** `layer-boundaries.test.ts` 解析 `@/` 别名与相对 import，发现 `features → app`、`shared → features/app`、跨 feature import 或越出 feature 根目录的相对 import 时失败，`@workspace/*` 与第三方包不视为违规

#### Scenario: 跨 feature 组合上移

- **WHEN** 两个 feature 需要共享 UI 或组合流程
- **THEN** 在 `app/` 的路由/布局中组合，或把真正通用的部分提升到共享层，而不是在 feature 内 import 另一个 feature 的内部文件

#### Scenario: 共享代码不回流

- **WHEN** 新增一个只被单个 feature 使用的组件、hook 或常量
- **THEN** 它留在该 feature 内，不提升到 `src/components`、`src/hooks`、`src/lib` 或 `src/types`

### Requirement: 请求与配置集中

`apps/frontend/src/config/index.ts` SHALL 作为构建期配置唯一入口，至少导出 BFF 地址与应用版本；`apps/frontend/src/lib` SHALL 提供可复用的 BFF 请求客户端。Feature API MUST 使用该客户端，MUST NOT 在每个调用点新建请求实例或内联 `NEXT_PUBLIC_*` 变量。生产构建 MUST 在 `next.config.ts` 的构建期校验 BFF 地址；缺少或非法时构建失败。

#### Scenario: 新增 BFF 请求

- **WHEN** 新增一个业务域的 BFF 请求函数
- **THEN** 它从 `src/lib` 的共享客户端发起请求，BFF 地址来自 `src/config`，不在函数内新建 ky 实例或写 `process.env.NEXT_PUBLIC_BFF_URL`

#### Scenario: 配置只有一处

- **WHEN** 检查 `NEXT_PUBLIC_BFF_URL` 或 BFF 默认地址
- **THEN** 它只出现在 `src/config/index.ts`，其他源码通过导入读取

#### Scenario: 生产构建校验 BFF 地址

- **WHEN** 生产构建缺少 `NEXT_PUBLIC_BFF_URL` 或值不是合法 URL
- **THEN** `next build` 在加载 `next.config.ts` 时失败，不产出静态包

#### Scenario: 应用版本只有一处

- **WHEN** 检查 `package.json` 版本在界面中的使用
- **THEN** 版本值经 `src/config/` 导出，组件不写多级相对路径直接 import 包根 `package.json`
