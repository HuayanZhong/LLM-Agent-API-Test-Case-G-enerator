# bff

## 0.7.1

### 🩹 Patch Changes

- Updated dependencies []:
  - @workspace/config@0.7.1

## 0.7.0

### 🩹 Patch Changes

- Updated dependencies []:
  - @workspace/config@0.7.0

## 0.6.1

### 🩹 Patch Changes

- Updated dependencies []:
  - @workspace/config@0.6.1

## 0.6.0

### 🩹 Patch Changes

- Updated dependencies []:
  - @workspace/config@0.6.0

## 0.5.0

### 🩹 Patch Changes

- Updated dependencies []:
  - @workspace/config@0.5.0

## 0.4.1

### 🩹 Patch Changes

- 已确认邮箱重复注册返回 409 并引导登录；注册页新增对应提示，重发接口保持不暴露账号状态。 ([`683fceb`](https://github.com/HuayanZhong/LLM-Agent-API-Test-Case-G-enerator/commit/683fcebc4636f95467ab1f1c69d5b33093f7520a))
- Updated dependencies []:
  - @workspace/config@0.4.1

## 0.4.0

### ✨ Minor Changes

- 新增 BFF 认证端点：`POST /auth/login`、`GET /auth/session`、`POST /auth/logout`。渲染进程通过 `x-session-id` 头携带不透明会话 id，会话临近到期时用 refresh token 续期；入参改用 `zod` + Nest 12 的 `StandardSchemaValidationPipe` 校验，CORS 只放行开发态与打包态两个 Origin。 ([`d9db8af`](https://github.com/HuayanZhong/LLM-Agent-API-Test-Case-G-enerator/commit/d9db8af4fc3d6ea74d9709ad624a6ec8c97b66fb))
- 新增 OpenAPI 文档：`GET /docs` 提供 Swagger UI、`GET /docs-json` 提供 OpenAPI 3.0。文档 schema 直接由登录 Zod schema 与 `AuthSession` / `HealthResponse` 的标准 schema 生成，不引入 DTO 类；`x-session-id` 以 apiKey security scheme 记录。 ([`d9db8af`](https://github.com/HuayanZhong/LLM-Agent-API-Test-Case-G-enerator/commit/d9db8af4fc3d6ea74d9709ad624a6ec8c97b66fb))
- 接入 Supabase 邮箱验证码注册，支持申请、重发、校验和验证后登录。 ([`ba908d7`](https://github.com/HuayanZhong/LLM-Agent-API-Test-Case-G-enerator/commit/ba908d7d85722344026702f2286bca5631ef3010))

### 🩹 Patch Changes

- 新增 `openapi:export` 与 `apps/bff/openapi.json`：把 `/docs-json` 的同一份 OpenAPI 3.0 文档导出为仓库文件，供 Apifox 等工具从 Git 导入；版本号取自 `package.json`，导出脚本不监听端口、不访问 Supabase。 ([`d9db8af`](https://github.com/HuayanZhong/LLM-Agent-API-Test-Case-G-enerator/commit/d9db8af4fc3d6ea74d9709ad624a6ec8c97b66fb))
- Updated dependencies []:
  - @workspace/config@0.4.0

## 0.3.0

### 🩹 Patch Changes

- Updated dependencies []:
  - @workspace/config@0.3.0

## 0.2.0

### 🩹 Patch Changes

- Updated dependencies []:
  - @workspace/config@0.2.0

## 0.1.0

### 🩹 Patch Changes

- Updated dependencies []:
  - @workspace/config@0.1.0

## 0.0.1

### 🩹 Patch Changes

- 7f287c5: 初始化项目，完成骨架建设，测试版本号更迭功能
- Updated dependencies [7f287c5]
  - @workspace/config@0.0.1
