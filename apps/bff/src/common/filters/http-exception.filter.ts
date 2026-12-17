import { Catch, HttpException, HttpStatus, Logger } from "@nestjs/common"
import type { ArgumentsHost, ExceptionFilter } from "@nestjs/common"
import { HttpAdapterHost } from "@nestjs/core"
import type { ServerResponse } from "node:http"
import { REQUEST_ID_HEADER } from "../../config/headers.ts"
import { PublicHttpError } from "../exceptions/public-http-error.exception.ts"
import { ensureRequestId } from "../middleware/request-context.middleware.ts"

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name)

  constructor(private readonly adapterHost: HttpAdapterHost) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<ServerResponse>()
    const adapter = this.adapterHost.httpAdapter
    const statusCode =
      exception instanceof HttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR
    // 流或文件已开始发送时，HTTP 状态和响应体均不能再被替换。
    if (adapter.isHeadersSent(response)) {
      // 响应已开始发送时无法再写错误体，但未知 5xx 仍要留痕，避免静默丢失。
      if (statusCode >= 500) {
        const header = response.getHeader(REQUEST_ID_HEADER)
        const requestId = typeof header === "string" ? header : "unknown"
        this.logServerError(
          "响应已开始发送后发生异常",
          requestId,
          statusCode,
          "response_already_sent",
          exception,
        )
      }
      adapter.end(response)
      return
    }

    const requestId = ensureRequestId(response)
    const publicError = exception instanceof PublicHttpError ? exception.body : undefined
    // 只有显式标记的错误能提供公开文案，防止解析器和未知异常泄露输入或上游详情。
    const body = publicError ?? {
      statusCode,
      code: statusCode >= 500 ? "internal_error" : `http_${statusCode}`,
      message: statusCode >= 500 ? "服务暂时不可用" : "请求无法处理",
    }
    if (statusCode >= 500) {
      this.logServerError("请求处理失败", requestId, statusCode, body.code, exception)
    }
    adapter.reply(response, { ...body, requestId }, statusCode)
  }

  /** 只记录异常类名，保留失败分类而不泄露 message、输入或上游细节。 */
  private logServerError(
    message: string,
    requestId: string,
    statusCode: number,
    code: string,
    exception: unknown,
  ): void {
    this.logger.error(message, {
      requestId,
      statusCode,
      code,
      exception: exception instanceof Error ? exception.name : typeof exception,
    })
  }
}
