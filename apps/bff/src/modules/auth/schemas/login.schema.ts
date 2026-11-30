import type { z } from "zod"
import { credentialsSchema } from "./credentials.schema.ts"

/**
 * 登录请求体就是凭据本身；不要在这里重复字段规则。
 * 未知字段由 z.object 默认剔除，controller 拿到的是干净对象。
 */
export const loginBodySchema = credentialsSchema

export type LoginBody = z.infer<typeof loginBodySchema>
