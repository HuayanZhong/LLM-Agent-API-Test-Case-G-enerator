import { screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import AuthLayout from "@/app/(auth)/layout"

import { renderWithIntl } from "./test-utils"

vi.mock("next-themes", () => ({
  useTheme: () => ({ resolvedTheme: "light", setTheme: vi.fn<() => void>() }),
}))

describe("AuthLayout", () => {
  it("组合品牌栏、移动端标识和表单内容", () => {
    renderWithIntl(
      <AuthLayout>
        <p>认证表单内容</p>
      </AuthLayout>,
    )

    expect(screen.getByText("认证表单内容")).toBeInTheDocument()
    expect(screen.getAllByText("接口测试用例辅助生成系统").length).toBeGreaterThan(0)
  })
})
