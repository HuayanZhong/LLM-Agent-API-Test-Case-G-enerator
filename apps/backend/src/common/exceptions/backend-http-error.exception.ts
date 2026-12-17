import { HttpException, HttpStatus, type StandardSchemaValidationPipeOptions } from "@nestjs/common"
import type { FieldError } from "@workspace/types"

/** 异常过滤器输出的内部错误体，不含请求 ID。 */
export interface BackendError {
  statusCode: number
  code: string
  message: string | string[]
  fields?: FieldError[]
}

type ValidationErrorFactory = NonNullable<StandardSchemaValidationPipeOptions["exceptionFactory"]>

/** 只用 backend 自己的文案创建可公开异常，未知异常不能进这里。 */
export class BackendHttpError extends HttpException {
  constructor(statusCode: number, code: string, message: string | string[], fields?: FieldError[]) {
    super({ statusCode, code, message, fields }, statusCode)
  }

  /** 复用 HttpException 已保存的响应对象，避免错误体出现两份状态。 */
  get body(): BackendError {
    return this.getResponse() as BackendError
  }
}

/** 保留校验消息数组，并提供可供调用方定位字段的结构化路径。 */
export function invalidInput(issues: Parameters<ValidationErrorFactory>[0]): BackendHttpError {
  const fields: FieldError[] = []
  const messages = issues.slice(0, 20).map((issue) => {
    const segments =
      issue.path?.map((segment: unknown) => {
        if (segment === null || segment === undefined) return ""
        const key = typeof segment === "object" ? (segment as { key?: unknown }).key : segment
        return key === null || key === undefined ? "" : String(key)
      }) ?? []
    const path = segments.join(".")
    // 公开路径采用字段标识符；任一段为空或命中非法字符都回退安全提示。
    if (
      !path ||
      segments.some((segment) => segment === "") ||
      !/^[a-zA-Z0-9_.-]{1,128}$/.test(path)
    ) {
      return "请求参数有误"
    }
    fields.push({ path, code: "invalid_value" })
    return `${path}: 字段值无效`
  })
  return new BackendHttpError(HttpStatus.BAD_REQUEST, "validation_failed", messages, fields)
}
