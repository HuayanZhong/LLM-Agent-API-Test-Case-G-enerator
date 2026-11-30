import { describe, expect, it } from "vitest"
import { loginBodySchema } from "../schemas/login.schema.ts"

describe("loginBodySchema", () => {
  it("合法输入解析为干净对象", () => {
    const result = loginBodySchema.safeParse({
      email: "user@example.com",
      password: "123456",
    })

    expect(result.success).toBe(true)
    expect(result.data).toEqual({
      email: "user@example.com",
      password: "123456",
    })
  })

  it("邮箱格式错误指向 email 字段", () => {
    const result = loginBodySchema.safeParse({ email: "not-an-email", password: "123456" })

    expect(result.success).toBe(false)
    expect(result.error?.issues[0]?.path).toEqual(["email"])
  })

  it("密码不足 6 位指向 password 字段", () => {
    const result = loginBodySchema.safeParse({ email: "user@example.com", password: "12345" })

    expect(result.success).toBe(false)
    expect(result.error?.issues[0]?.path).toEqual(["password"])
  })

  it("多余字段被剔除", () => {
    const result = loginBodySchema.safeParse({
      email: "user@example.com",
      password: "123456",
      role: "admin",
    })

    expect(result.success).toBe(true)
    expect(result.data).not.toHaveProperty("role")
  })
})
