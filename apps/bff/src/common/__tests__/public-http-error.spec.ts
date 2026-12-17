import { describe, expect, it } from "vitest"
import { invalidInput } from "../exceptions/public-http-error.exception.ts"

type ValidationIssues = Parameters<typeof invalidInput>[0]

describe("invalidInput", () => {
  it("保留正常字段路径并标记 invalid_value", () => {
    const error = invalidInput([{ message: "bad", path: ["email"] }] as unknown as ValidationIssues)

    expect(error.body).toMatchObject({
      statusCode: 400,
      code: "validation_failed",
      message: ["email: 字段值无效"],
      fields: [{ path: "email", code: "invalid_value" }],
    })
  })

  it("路径段为 null 时回退安全文案而不是抛错", () => {
    const error = invalidInput([
      { message: "null path", path: [null] },
    ] as unknown as ValidationIssues)

    expect(error.body).toMatchObject({
      statusCode: 400,
      code: "validation_failed",
      message: ["请求参数有误"],
      fields: [],
    })
  })

  it("对象段带 key 时拼入路径，缺 key 时归为空段", () => {
    const error = invalidInput([
      { message: "object keyed", path: [{ key: "items" }, "name"] },
      { message: "object keyless", path: [{}] },
    ] as unknown as ValidationIssues)

    expect(error.body.fields).toEqual([{ path: "items.name", code: "invalid_value" }])
    expect(error.body.message).toEqual(["items.name: 字段值无效", "请求参数有误"])
  })

  it("路径前段为空时整条路径回退通用提示，不输出以点开头的字段", () => {
    const error = invalidInput([
      { message: "null then email", path: [null, "email"] },
      { message: "keyless then email", path: [{}, "email"] },
    ] as unknown as ValidationIssues)

    expect(error.body.fields).toEqual([])
    expect(error.body.message).toEqual(["请求参数有误", "请求参数有误"])
  })

  it("不安全路径不进入 fields 且不回显原文", () => {
    const error = invalidInput([
      { message: "unsafe path", path: ["bad path", "secret value"] },
    ] as unknown as ValidationIssues)

    expect(error.body.fields).toEqual([])
    expect(error.body.message).toEqual(["请求参数有误"])
    expect(JSON.stringify(error.body)).not.toContain("secret value")
  })
})
