import { describe, expect, it } from "vitest"
import { invalidInput } from "../exceptions/backend-http-error.exception.js"

type ValidationIssues = Parameters<typeof invalidInput>[0]

describe("invalidInput", () => {
  it("路径段为 null 时回退安全文案", () => {
    const issues = [{ message: "null path", path: [null] }] as unknown as ValidationIssues
    const error = invalidInput(issues)

    expect(error.body).toMatchObject({
      statusCode: 400,
      code: "validation_failed",
      message: ["请求参数有误"],
      fields: [],
    })
  })

  it("对象段带 key 时拼入路径，缺 key 时归为空段", () => {
    const issues = [
      { message: "object keyed", path: [{ key: "items" }, "name"] },
      { message: "object keyless", path: [{}] },
    ] as unknown as ValidationIssues
    const error = invalidInput(issues)

    expect(error.body.fields).toEqual([{ path: "items.name", code: "invalid_value" }])
    expect(error.body.message).toEqual(["items.name: 字段值无效", "请求参数有误"])
  })

  it("路径前段为空时整条路径回退通用提示，不输出以点开头的字段", () => {
    const issues = [
      { message: "null then email", path: [null, "email"] },
      { message: "keyless then email", path: [{}, "email"] },
    ] as unknown as ValidationIssues
    const error = invalidInput(issues)

    expect(error.body.fields).toEqual([])
    expect(error.body.message).toEqual(["请求参数有误", "请求参数有误"])
  })
})
