import { Logger } from "@nestjs/common"
import { randomUUID } from "node:crypto"
import type { IncomingMessage, ServerResponse } from "node:http"
import { REQUEST_ID_HEADER } from "../../config/headers.js"

const accessLogger = new Logger("HttpAccess")

type RoutedRequest = IncomingMessage & { route?: { path?: string } }

/** 只复用非空请求头；空串视为未提供，避免响应里出现无效 ID。 */
function readRequestId(request: IncomingMessage): string | undefined {
  const header = request.headers[REQUEST_ID_HEADER]
  const value = Array.isArray(header) ? header[0] : header
  return value && value.length > 0 ? value : undefined
}

/** 读取已写回的请求 ID，缺失时用调用方值或新 UUID；中间件与异常过滤器共用同一来源。 */
export function ensureRequestId(response: ServerResponse, fallbackId?: string): string {
  const header = response.getHeader(REQUEST_ID_HEADER)
  if (typeof header === "string") return header
  const requestId = fallbackId ?? randomUUID()
  response.setHeader(REQUEST_ID_HEADER, requestId)
  return requestId
}

/** 为单次 HTTP 请求建立追踪信息，覆盖正常响应与客户端提前断开。 */
export function requestContext(
  request: RoutedRequest,
  response: ServerResponse,
  next: () => void,
): void {
  // 调用方给了请求 ID 就优先用它；ensureRequestId 负责写回响应头并生成缺失值。
  const requestId = ensureRequestId(response, readRequestId(request))
  const startedAt = performance.now()

  // Node 16+ 在响应完成或连接提前断开时都只触发一次 close，无需再监听 finish。
  response.once("close", () => {
    accessLogger.log("request completed", {
      requestId,
      method: request.method,
      // 未匹配到路由的请求（404、预检）用固定分类，便于过滤。
      route: request.route?.path ?? "unmatched",
      statusCode: response.statusCode,
      durationMs: Math.round(performance.now() - startedAt),
      aborted: !response.writableFinished,
    })
  })
  next()
}
