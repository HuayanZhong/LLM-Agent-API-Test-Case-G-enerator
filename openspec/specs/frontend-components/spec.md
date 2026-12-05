# frontend-components Specification

## Purpose

明确前端目录的分层与依赖方向：`app/` 只做路由装配，业务域按 `features/<domain>` 聚合，共享层按职责分为 `components/`、`providers/`、`config/`、`lib/`、`hooks/` 与 `types/`；依赖只能从 app 流向 features，再流向共享层，不允许反向或跨 feature 深层依赖。该能力只约束代码组织，不改变用户可见行为。

## Requirements

### Requirement: 全局组件按职责分层

`apps/frontend/src/components` SHALL 只放跨 feature 复用的 UI：全局窗口 chrome MUST 放在 `layout/`；可交互的主题、语言等切换控件 MUST 放在 `controls/`。全局 Provider MUST 放在 `apps/frontend/src/providers/`，不得再放 `components/layout/` 或 `app/`。`layout/` MAY 组合 `controls/`；`controls/` MAY 依赖 `providers/` 的共享上下文 hook（如语言偏好）；`layout/`、`controls/`、`providers/` 之间 MUST 不形成循环。全局目录 MUST NOT 放置页面专属业务组件。

#### Scenario: 新增布局级能力归位

- **WHEN** 新增一个包裹根布局的 Provider 或一个窗口级 chrome 组件
- **THEN** Provider 放在 `src/providers/`，窗口 chrome 放在 `src/components/layout/`，都不平铺在 `src/components/` 或 `controls/`

#### Scenario: 新增切换控件归位

- **WHEN** 新增一个用户可操作的主题、语言或视图切换控件
- **THEN** 文件放在 `src/components/controls/`，并可由 `layout/` 组合

#### Scenario: 依赖方向不被反转

- **WHEN** 检查 `src/components/controls/`、`src/components/layout/` 与 `src/providers/` 的 import
- **THEN** `controls/` 不 import 布局组合或窗口 chrome，只允许依赖 `providers/` 的共享上下文 hook；`layout/` 可以组合 `controls/`；三者不形成循环

#### Scenario: 页面专属组件不进入全局目录

- **WHEN** 组件只在某个 feature 或认证流程内使用
- **THEN** 它留在对应 feature 的组件目录，不提升到 `src/components/`

### Requirement: 认证私有组件按域分组

`apps/frontend/src/features/auth/components` SHALL 分为 `brand/`、`forms/` 与 `fields/`：品牌栏、产品标识与扫描背景 MUST 放在 `brand/`；登录与注册表单 MUST 放在 `forms/`；邮箱、密码、验证码字段 MUST 放在 `fields/`。目录内部 MUST 使用相对 import，MUST NOT 把认证组件移回 `app/(auth)/_components`、全局 `components/` 或 `packages/ui`。

#### Scenario: 品牌与装饰归入 brand

- **WHEN** 新增或调整登录品牌栏、产品标记、产品标识或扫描线背景
- **THEN** 文件在 `features/auth/components/brand/`，并由品牌栏或认证布局引用

#### Scenario: 表单归入 forms

- **WHEN** 新增登录或注册表单
- **THEN** 文件在 `features/auth/components/forms/`，字段组件从 `../fields/` 引用

#### Scenario: 字段归入 fields

- **WHEN** 新增邮箱、密码或验证码输入字段
- **THEN** 文件在 `features/auth/components/fields/`，不放入 `forms/` 或全局 `components/`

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

### Requirement: 共享层与依赖方向

`apps/frontend/src` SHALL 提供共享层：`components/`（跨 feature UI）、`providers/`（全局上下文）、`config/`（构建期配置）、`lib/`（跨 feature 纯逻辑与预配置客户端）、`hooks/`（跨 feature hooks，按需创建）、`types/`（全局类型声明）。依赖方向 MUST 为 `app → features → shared`；`features` MUST NOT import `app`；`shared` MUST NOT import `features` 或 `app`；`features` 之间默认 MUST NOT 互相 import，需要组合时在 `app/` 层完成。

#### Scenario: 依赖方向检查

- **WHEN** 检查 `src/features` 对 `src/app`、`src/components`、`src/providers`、`src/config`、`src/lib`、`src/types` 的 import
- **THEN** 不存在 `features → app`、`shared → features` 或 `shared → app` 的反向边

#### Scenario: 跨 feature 组合上移

- **WHEN** 两个 feature 需要共享 UI 或组合流程
- **THEN** 在 `app/` 的路由/布局中组合，或把真正通用的部分提升到共享层，而不是在 feature 内 import 另一个 feature 的内部文件

#### Scenario: 共享代码不回流

- **WHEN** 新增一个只被单个 feature 使用的组件、hook 或常量
- **THEN** 它留在该 feature 内，不提升到 `src/components`、`src/hooks`、`src/lib` 或 `src/types`

### Requirement: 请求与配置集中

`apps/frontend/src/config` SHALL 集中构建期配置，至少包含 BFF 地址与应用版本；`apps/frontend/src/lib` SHALL 提供可复用的 BFF 请求客户端。Feature API MUST 使用该客户端，MUST NOT 在每个调用点新建请求实例或内联 `NEXT_PUBLIC_*` 变量。生产构建 MUST 在 `next.config.ts` 的构建期校验 BFF 地址；缺少或非法时构建失败。

#### Scenario: 新增 BFF 请求

- **WHEN** 新增一个业务域的 BFF 请求函数
- **THEN** 它从 `src/lib` 的共享客户端发起请求，BFF 地址来自 `src/config`，不在函数内新建 ky 实例或写 `process.env.NEXT_PUBLIC_BFF_URL`

#### Scenario: 配置只有一处

- **WHEN** 检查 `NEXT_PUBLIC_BFF_URL` 或 BFF 默认地址
- **THEN** 它只出现在 `src/config/`，其他源码通过导入读取

#### Scenario: 生产构建校验 BFF 地址

- **WHEN** 生产构建缺少 `NEXT_PUBLIC_BFF_URL` 或值不是合法 URL
- **THEN** `next build` 在加载 `next.config.ts` 时失败，不产出静态包

#### Scenario: 应用版本只有一处

- **WHEN** 检查 `package.json` 版本在界面中的使用
- **THEN** 版本值经 `src/config/` 导出，组件不写多级相对路径直接 import 包根 `package.json`
