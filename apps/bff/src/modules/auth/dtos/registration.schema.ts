import { z } from "zod"
import type { SignupEmailBody, VerifySignupCodeBody } from "../types/auth.types.ts"
import { credentialsSchema } from "./credentials.schema.ts"

/** 发码只需要邮箱；从凭据基座派生，避免重复字段规则。 */
export const signupEmailSchema = credentialsSchema.pick({
  email: true,
}) satisfies z.ZodType<SignupEmailBody>

/** 验证码固定八位数字；是否有效仍由 Supabase 最终确认。 */
export const signupCodeSchema = signupEmailSchema.extend({
  code: z.string().regex(/^\d{8}$/),
}) satisfies z.ZodType<VerifySignupCodeBody>
