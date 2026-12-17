import { HttpException, HttpStatus, type StandardSchemaValidationPipeOptions } from "@nestjs/common"
import type { FieldError, HttpErrorBody } from "@workspace/types"
import { z } from "zod"

/** 异常过滤器输出、不含请求 ID 的公开错误体。 */
export interface PublicError {
  statusCode: number
  code: string
  message: string | string[]
  fields?: FieldError[]
}

const fieldErrorSchema = z.object({
  path: z.string(),
  code: z.string(),
}) satisfies z.ZodType<FieldError>

/** BFF HTTP 失败的公开形状，供 OpenAPI 与异常过滤器共用。 */
export const httpErrorSchema = z
  .object({
    statusCode: z.number(),
    code: z.string(),
    message: z.union([z.string(), z.array(z.string())]),
    requestId: z.uuid(),
    fields: z.array(fieldErrorSchema).optional(),
  })
  .describe("BFF HTTP 公开错误") satisfies z.ZodType<HttpErrorBody>

type ValidationErrorFactory = NonNullable<StandardSchemaValidationPipeOptions["exceptionFactory"]>

/** 只用 BFF 自己定义的文案创建可公开异常，上游错误须先映射。 */
export class PublicHttpError extends HttpException {
  constructor(statusCode: number, code: string, message: string | string[], fields?: FieldError[]) {
    super({ statusCode, code, message, fields }, statusCode)
  }

  /** 复用 `HttpException` 已保存的响应对象，避免公开错误体出现两份状态。 */
  get body(): PublicError {
    return this.getResponse() as PublicError
  }
}

/** 保留校验消息数组，并提供可供表单使用的结构化路径。 */
export function invalidInput(issues: Parameters<ValidationErrorFactory>[0]): PublicHttpError {
  const fields: FieldError[] = []
  const messages = issues.slice(0, 20).map((issue) => {
    const segments =
      issue.path?.map((segment: unknown) => {
        // null 也是 object，按段判空避免取 .key 时抛 TypeError 把 400 变成 500。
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
  return new PublicHttpError(HttpStatus.BAD_REQUEST, "validation_failed", messages, fields)
}
