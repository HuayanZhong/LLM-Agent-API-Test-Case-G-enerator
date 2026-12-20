import { screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import AuthLayout from "@/app/(auth)/layout"

import { renderWithIntl } from "./test-utils"

vi.mock("next-themes", () => ({
  useTheme: () => ({ resolvedTheme: "light", setTheme: vi.fn<() => void>() }),
}))

// 标题栏依赖语言与主题上下文，这里只确认认证布局把它挂在路由组内。
vi.mock("@/components/app-titlebar", () => ({
  AppTitlebar: () => <div data-testid="app-titlebar" />,
}))

describe("AuthLayout", () => {
  it("组合品牌栏、移动端标识、表单内容与全局标题栏", () => {
    renderWithIntl(
      <AuthLayout>
        <p>认证表单内容</p>
      </AuthLayout>,
    )

    expect(screen.getByText("认证表单内容")).toBeInTheDocument()
    expect(screen.getAllByText("接口测试用例辅助生成系统").length).toBeGreaterThan(0)
    expect(screen.getByTestId("app-titlebar")).toBeInTheDocument()
  })
})
