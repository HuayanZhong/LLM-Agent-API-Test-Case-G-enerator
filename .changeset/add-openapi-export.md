---
"bff": patch
---

新增 `openapi:export` 与 `apps/bff/openapi.json`：把 `/docs-json` 的同一份 OpenAPI 3.0 文档导出为仓库文件，供 Apifox 等工具从 Git 导入；版本号取自 `package.json`，导出脚本不监听端口、不访问 Supabase。
