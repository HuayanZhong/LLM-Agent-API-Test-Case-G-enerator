import { MIN_PASSWORD_LENGTH, VERIFICATION_CODE_LENGTH } from "./auth-constants"

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export type AuthField = "email" | "password" | "code"

/**
 * 校验只产出错误键：文案在展示层按当前语言解析，英文与中文共享同一组语义。
 * 插值参数（密码长度、验证码位数）由展示层传入，不写进键本身。
 */
export type AuthErrorKey =
  | "emailRequired"
  | "emailInvalid"
  | "passwordRequired"
  | "passwordMin"
  | "passwordInvalid"
  | "codeRequired"
  | "codeFormat"

export type AuthErrors = Partial<Record<AuthField, AuthErrorKey>>

const serverValidationKeys = {
  email: "emailInvalid",
  password: "passwordInvalid",
  code: "codeFormat",
} satisfies Record<AuthField, AuthErrorKey>

/** 把 BFF 返回的字段路径映射为前端文案键；路径来自当前请求体，无需再传白名单。 */
export function serverAuthErrors(paths: string[]): AuthErrors | undefined {
  const errors: AuthErrors = {}
  for (const field of Object.keys(serverValidationKeys) as AuthField[]) {
    if (paths.includes(field)) errors[field] = serverValidationKeys[field]
  }
  return Object.keys(errors).length ? errors : undefined
}

interface LoginInput {
  email: string
  password: string
}

interface RegisterInput {
  email: string
  code: string
}

/** 邮箱只做格式检查，不判断是否已注册；账号状态由 BFF 处理。 */
export function validateEmail(email: string): AuthErrorKey | undefined {
  const trimmed = email.trim()
  if (!trimmed) {
    return "emailRequired"
  }
  if (!EMAIL_PATTERN.test(trimmed)) {
    return "emailInvalid"
  }
  return undefined
}

/** 纯空白密码视为未填写；长度按原值计算，保留密码中间的空格。 */
function validatePasswordField(password: string): AuthErrorKey | undefined {
  if (!password.trim()) {
    return "passwordRequired"
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    return "passwordMin"
  }
  return undefined
}

/** 验证码必须是固定长度的纯数字；是否有效由 BFF 最终确认。 */
function validateCodeField(code: string): AuthErrorKey | undefined {
  if (!code.trim()) {
    return "codeRequired"
  }
  if (code.length !== VERIFICATION_CODE_LENGTH || !/^\d+$/.test(code)) {
    return "codeFormat"
  }
  return undefined
}

export function validateLogin({ email, password }: LoginInput): AuthErrors {
  const errors: AuthErrors = {}
  const emailError = validateEmail(email)
  if (emailError) {
    errors.email = emailError
  }
  const passwordError = validatePasswordField(password)
  if (passwordError) {
    errors.password = passwordError
  }
  return errors
}

/** 验证已收到的注册验证码只需要邮箱与验证码，允许刷新后恢复。 */
export function validateSignupVerification({ email, code }: RegisterInput): AuthErrors {
  const errors: AuthErrors = {}
  const emailError = validateEmail(email)
  if (emailError) {
    errors.email = emailError
  }
  const codeError = validateCodeField(code)
  if (codeError) {
    errors.code = codeError
  }
  return errors
}
