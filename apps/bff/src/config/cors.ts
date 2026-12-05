import type { CorsOptions } from "@nestjs/common/interfaces/external/cors-options.interface.js"
import { REQUEST_ID_HEADER, SESSION_HEADER } from "./headers.ts"

/**
 * 桌面端只有两个渲染来源：开发态前端 dev server 与打包态 app://。
 * 不按环境变量配置：换端口属于有意破坏，改常量即可，避免为一个值铺三份文档。
 */
export const ALLOWED_ORIGINS = ["http://localhost:3000", "app://bundle"]

/**
 * 认证请求都带 JSON 头与自定义会话头，必然触发预检；
 * `x-session-id` 必须出现在 allowedHeaders，否则浏览器会拦掉登录后的所有请求。
 */
export const corsOptions: CorsOptions = {
  origin: ALLOWED_ORIGINS,
  methods: ["GET", "POST"],
  allowedHeaders: ["content-type", SESSION_HEADER],
  exposedHeaders: [REQUEST_ID_HEADER],
  // 会话走自定义头而不是 cookie，不需要凭据模式。
  credentials: false,
  maxAge: 600,
}
