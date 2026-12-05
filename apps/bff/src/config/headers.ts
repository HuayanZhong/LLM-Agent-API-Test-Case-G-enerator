/**
 * 渲染进程携带不透明会话 id 的唯一入口。
 * 放在 config 层供 guard、controller、CORS 与 OpenAPI 共用，
 * 避免 config（基础设施）反向依赖 modules/auth。
 */
export const SESSION_HEADER = "x-session-id"

/** BFF 生成的请求追踪标识，同时用于响应、日志与 CORS 暴露。 */
export const REQUEST_ID_HEADER = "x-request-id"
