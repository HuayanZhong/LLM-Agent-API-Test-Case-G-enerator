/** 登录 / 注册共享常量：校验长度与验证码冷却集中在这里。 */

/** 密码最小长度；校验规则与错误文案共用，避免两处漂移。 */
export const MIN_PASSWORD_LENGTH = 6

/** 邮箱验证码为 8 位数字，与 Supabase Email OTP length 一致。 */
export const VERIFICATION_CODE_LENGTH = 8

/** 发送验证码后的冷却秒数，避免连续点击。 */
export const CODE_RESEND_SECONDS = 60
