import { screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import NotFound from "@/app/not-found"
import { renderWithIntl } from "./test-utils"

// 标题栏依赖主题与语言上下文；这里只确认 404 页挂着它，交互由 app-titlebar.test.tsx 覆盖。
vi.mock("@/components/app-titlebar", () => ({
  AppTitlebar: () => <div data-testid="app-titlebar" />,
}))

describe("NotFound", () => {
  it("未知地址仍挂标题栏并提供返回登录入口", () => {
    renderWithIntl(<NotFound />)

    expect(screen.getByTestId("app-titlebar")).toBeInTheDocument()
    expect(screen.getByRole("heading", { level: 1, name: "页面不存在" })).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "返回登录页" })).toHaveAttribute(
      "href",
      expect.stringMatching(/^\/login\/?$/),
    )
  })
})
