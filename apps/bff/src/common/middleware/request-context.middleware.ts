import { Logger } from "@nestjs/common"
import { randomUUID } from "node:crypto"
import type { IncomingMessage, ServerResponse } from "node:http"
import { REQUEST_ID_HEADER } from "../../config/headers.ts"

const accessLogger = new Logger("HttpAccess")

type RoutedRequest = IncomingMessage & { route?: { path?: string } }

/** 读取或生成请求标识；中间件与异常过滤器共用同一来源，保证响应与日志可关联。 */
export function ensureRequestId(response: ServerResponse): string {
  const header = response.getHeader(REQUEST_ID_HEADER)
  if (typeof header === "string") return header
  const requestId = randomUUID()
  response.setHeader(REQUEST_ID_HEADER, requestId)
  return requestId
}

/** 为单次 HTTP 请求建立追踪信息，覆盖正常响应与客户端提前断开。 */
export function requestContext(
  request: RoutedRequest,
  response: ServerResponse,
  next: () => void,
): void {
  const requestId = ensureRequestId(response)
  const startedAt = performance.now()

  // Node 16+ 在响应完成或连接提前断开时都只触发一次 close，无需再监听 finish。
  response.once("close", () => {
    accessLogger.log("request completed", {
      requestId,
      method: request.method,
      // 未匹配到路由的请求（预检、404、文档静态资源）用固定分类，便于过滤。
      route: request.route?.path ?? "unmatched",
      statusCode: response.statusCode,
      durationMs: Math.round(performance.now() - startedAt),
      aborted: !response.writableFinished,
    })
  })
  next()
}
