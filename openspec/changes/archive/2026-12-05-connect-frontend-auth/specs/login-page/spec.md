## MODIFIED Requirements

### Requirement: 静态登录页入口

系统 SHALL 静态导出 `/login/`，根路径 `/` MUST 在客户端跳转到 `/login/`。

#### Scenario: 直接访问登录页
- **WHEN** 用户访问 `/login/`
- **THEN** 页面渲染邮箱登录表单与产品信息，且构建产物包含 `out/login/index.html`

#### Scenario: 根路径进入登录页
- **WHEN** 用户访问 `/`
- **THEN** 页面在客户端跳转到 `/login/`

#### Scenario: 桌面端嵌套路由加载
- **WHEN** Electron 生产包通过 `app://` 访问 `/login/`
- **THEN** 登录页及其静态资源正常加载，无需运行 Next 服务端

### Requirement: 登录表单校验

登录页 SHALL 提供必填的邮箱与密码输入。邮箱 MUST 符合基本邮箱格式，密码 MUST 至少 6 位。校验失败 MUST 显示字段错误和表单级 Toast，并阻止请求。

#### Scenario: 空表单提交
- **WHEN** 用户未填写邮箱与密码就提交
- **THEN** 两个字段分别显示必填错误，并出现“请检查登录信息”的 Toast

#### Scenario: 邮箱格式错误
- **WHEN** 用户填写不符合邮箱格式的内容并提交
- **THEN** 邮箱字段显示格式错误，焦点移到邮箱输入框，页面不显示提交成功提示

#### Scenario: 密码长度不足
- **WHEN** 用户填写合法邮箱并输入少于 6 位的密码后提交
- **THEN** 密码字段显示长度错误，页面不显示提交成功提示

#### Scenario: 合法输入通过校验
- **WHEN** 用户填写合法邮箱与至少 6 位的密码后提交
- **THEN** 校验通过并向 BFF 提交登录请求

### Requirement: 记住邮箱

登录页 SHALL 提供“记住邮箱”选项。登录成功后，勾选时 MUST 保存邮箱，未勾选时 MUST 清除已保存的邮箱。密码 MUST NOT 落盘。

#### Scenario: 勾选后记住邮箱
- **WHEN** 用户勾选“记住邮箱”并成功登录
- **THEN** 邮箱偏好保存至本地，重新访问登录页时邮箱被预填

#### Scenario: 不勾选时清除
- **WHEN** 用户未勾选“记住邮箱”并成功登录
- **THEN** 本地不保留邮箱偏好，重新访问时邮箱为空

#### Scenario: 密码不落盘
- **WHEN** 用户提交登录表单
- **THEN** 浏览器存储中不存在密码值

### Requirement: 登录提交态

合法提交 SHALL 展示禁用与加载状态，并使用 `POST /auth/login` 认证。请求失败 MUST 保留表单输入，使用当前语言反馈并恢复可提交状态。

#### Scenario: 合法提交后的演示提示
- **WHEN** 用户提交通过本地校验且 BFF 接受的凭据
- **THEN** 前端保存会话 ID 并进入 `/workspace/`

#### Scenario: 校验失败的 Toast 汇总
- **WHEN** 用户提交未通过校验的表单
- **THEN** 字段错误保留在输入框下方，同时出现表单级错误 Toast

#### Scenario: 提交中防止重复
- **WHEN** 表单处于提交中的加载状态
- **THEN** 再次提交不会发起第二次登录请求

#### Scenario: BFF 拒绝登录
- **WHEN** BFF 返回凭据错误、邮箱未验证或限流
- **THEN** 登录页显示对应的本地化提示，不进入工作台

#### Scenario: 服务不可用
- **WHEN** 请求断网、超时或 BFF 暂时不可用
- **THEN** 登录页提示暂时无法连接并允许重新提交

### Requirement: 认证范围边界

登录 SHALL 通过 BFF 验证邮箱与密码。注册流程 SHALL 遵循 `register-page` 规格。

#### Scenario: 注册入口为演示
- **WHEN** 用户从登录页进入注册页
- **THEN** 前端打开由 `register-page` 定义的注册流程

#### Scenario: 不校验真实凭据
- **WHEN** 用户提交满足格式要求的邮箱与密码
- **THEN** 是否登录成功由 BFF 返回结果决定

## RENAMED Requirements

- FROM: `### Requirement: 演示提交态`
- TO: `### Requirement: 登录提交态`
