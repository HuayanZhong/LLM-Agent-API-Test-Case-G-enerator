import { applyDecorators, SerializeOptions } from "@nestjs/common"
import { ApiOkResponse } from "@nestjs/swagger"
import type { ZodType } from "zod"

/**
 * 成功响应同时声明运行时序列化 schema 与 OpenAPI 契约。
 * 两者引用同一个 schema，避免新端点只写文档而漏掉实际响应校验。
 */
export function ApiJsonResponse(description: string, schema: ZodType) {
  return applyDecorators(
    SerializeOptions({ schema }),
    ApiOkResponse({ description, standardSchema: schema }),
  )
}
