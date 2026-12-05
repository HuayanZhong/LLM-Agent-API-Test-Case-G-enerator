import { describe, expect, it } from "vitest"
import {
  validateEmail,
  validateLogin,
  validateSignupVerification,
} from "@/features/auth/lib/validate-auth"

// 校验契约：邮箱格式、密码至少 6 位、验证码 8 位数字；不判断邮箱是否已注册。
// 返回值是错误键，文案由展示层按当前语言解析。
describe("validateEmail", () => {
  it("空邮箱与只有空白的邮箱都报必填", () => {
    expect(validateEmail("")).toBe("emailRequired")
    expect(validateEmail("   ")).toBe("emailRequired")
  })

  it("缺少 @ 或域名后缀时报格式错误", () => {
    expect(validateEmail("tester")).toBe("emailInvalid")
    expect(validateEmail("tester@example")).toBe("emailInvalid")
  })

  it("合法邮箱返回 undefined", () => {
    expect(validateEmail("tester@example.com")).toBeUndefined()
  })
})

describe("validateLogin", () => {
  it("邮箱与密码为空时分别报错", () => {
    expect(validateLogin({ email: "", password: "" })).toEqual({
      email: "emailRequired",
      password: "passwordRequired",
    })
  })

  it("邮箱格式错误与密码过短可同时出现", () => {
    expect(validateLogin({ email: "tester", password: "12345" })).toEqual({
      email: "emailInvalid",
      password: "passwordMin",
    })
  })

  it("合法登录输入不返回错误", () => {
    expect(validateLogin({ email: "tester@example.com", password: "123456" })).toEqual({})
  })
})

describe("validateSignupVerification", () => {
  it("邮箱与验证码为空时分别报错", () => {
    expect(validateSignupVerification({ email: "", code: "" })).toEqual({
      email: "emailRequired",
      code: "codeRequired",
    })
  })

  it("验证码必须是 8 位数字", () => {
    expect(validateSignupVerification({ email: "tester@example.com", code: "123456" })).toEqual({
      code: "codeFormat",
    })
    expect(validateSignupVerification({ email: "tester@example.com", code: "1234567a" })).toEqual({
      code: "codeFormat",
    })
  })

  it("合法邮箱和验证码即可提交验证", () => {
    expect(validateSignupVerification({ email: "tester@example.com", code: "01234567" })).toEqual(
      {},
    )
  })
})
