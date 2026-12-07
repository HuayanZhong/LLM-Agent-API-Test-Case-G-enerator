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
})
