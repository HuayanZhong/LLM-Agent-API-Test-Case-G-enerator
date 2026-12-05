/** 字段级校验错误：路径是公开字段名，code 是稳定短码。 */
export interface FieldError {
  path: string
  code: string
}

/** BFF HTTP 失败的公开响应体；requestId 由异常过滤器补齐。 */
export interface HttpErrorBody {
  statusCode: number
  code: string
  message: string | string[]
  requestId: string
  fields?: FieldError[]
}
