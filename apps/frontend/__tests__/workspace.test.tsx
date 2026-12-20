import { fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { beforeEach, expect, it, vi } from "vitest"
import WorkspacePage from "@/app/workspace/page"
import type {
  getSession as getSessionRequest,
  logout as logoutRequest,
} from "@/features/auth/api/auth-api"
import { readSessionId, saveSessionId } from "@/features/auth/api/session-storage"
import { LocaleProvider } from "@/providers/locale-provider"

const { getSession, logout, router, navigation } = vi.hoisted(() => ({
  getSession: vi.fn<typeof getSessionRequest>(),
  logout: vi.fn<typeof logoutRequest>(),
  router: {
    push: vi.fn<(path: string) => void>(),
    replace: vi.fn<(path: string) => void>(),
  },
  navigation: { searchParams: new URLSearchParams() },
}))

vi.mock("next/navigation", () => ({
  useRouter: () => router,
  usePathname: () => "/workspace/",
  useSearchParams: () => navigation.searchParams,
}))
vi.mock("next-themes", () => ({
  useTheme: () => ({ resolvedTheme: "light", setTheme: vi.fn<() => void>() }),
}))
vi.mock("@/features/auth/api/auth-api", () => ({
  getSession,
  logout,
  authStatus: (error: { status?: number }) => error.status,
}))

beforeEach(() => {
  vi.resetAllMocks()
  window.sessionStorage.clear()
  window.localStorage.clear()
  navigation.searchParams = new URLSearchParams()
})

// 顶栏里的语言切换依赖 LocaleProvider；这里渲染整页，与根布局的上下文一致。
function renderWorkspace() {
  return render(
    <LocaleProvider>
      <WorkspacePage />
    </LocaleProvider>,
  )
}

it("没有会话时直接返回登录页，顶栏仍提供语言与主题入口", () => {
  renderWorkspace()
  expect(router.replace).toHaveBeenCalledWith("/login/")
  expect(getSession).not.toHaveBeenCalled()
  expect(screen.getByTestId("workspace-topbar")).toBeInTheDocument()
  expect(screen.getByRole("combobox", { name: /切换语言/ })).toBeInTheDocument()
  expect(screen.getByRole("switch", { name: "切换主题" })).toBeInTheDocument()
  expect(screen.queryByRole("navigation", { name: "工作台导航" })).not.toBeInTheDocument()
})

it("会话过期时清除 ID 并返回登录页", async () => {
  saveSessionId("opaque")
  getSession.mockRejectedValue({ status: 401 })
  renderWorkspace()
  await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/login/"))
  expect(readSessionId()).toBeNull()
})

it("临时故障保留会话，重试成功后展示用户，退出失败也可以重试", async () => {
  saveSessionId("opaque")
  getSession.mockRejectedValueOnce({ status: 503 }).mockResolvedValue({
    sessionId: "opaque",
    user: { id: "user", email: "test@example.com" },
  })
  logout.mockRejectedValueOnce(new Error()).mockResolvedValue(undefined)
  renderWorkspace()

  // 加载态：顶栏常驻，导航与受保护内容不出现。
  expect(screen.getByRole("status")).toBeInTheDocument()
  expect(screen.getByTestId("workspace-topbar")).toBeInTheDocument()
  expect(screen.queryByRole("navigation", { name: "工作台导航" })).not.toBeInTheDocument()

  expect(await screen.findByRole("alert")).toHaveTextContent("暂时无法确认会话")
  expect(readSessionId()).toBe("opaque")
  expect(screen.queryByText("test@example.com")).not.toBeInTheDocument()
  // 失败态：顶栏与切换入口仍可见。
  expect(screen.getByTestId("workspace-topbar")).toBeInTheDocument()
  expect(screen.getByRole("combobox", { name: /切换语言/ })).toBeInTheDocument()

  fireEvent.click(screen.getByRole("button", { name: "重试" }))
  expect(await screen.findByText("test@example.com")).toBeInTheDocument()
  expect(getSession).toHaveBeenLastCalledWith("opaque", expect.any(AbortSignal))

  // 就绪态：三区外壳出现，账号区固定在侧栏底部。
  const sidebar = screen.getByRole("navigation", { name: "工作台导航" }).closest("aside")!
  expect(within(sidebar).getByText("test@example.com")).toBeInTheDocument()
  expect(screen.getByRole("heading", { level: 1, name: "概览" })).toBeInTheDocument()
  expect(screen.queryByText("接口测试用例辅助生成系统")).not.toBeInTheDocument()

  const signOut = within(sidebar).getByRole("button", { name: "退出登录" })
  fireEvent.click(signOut)
  expect(screen.getByRole("button", { name: "正在退出…" })).toBeDisabled()
  expect(await screen.findByRole("alert")).toHaveTextContent("退出未完成")
  expect(readSessionId()).toBe("opaque")
  fireEvent.click(screen.getByRole("button", { name: "退出登录" }))
  await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/login/"))
  expect(logout).toHaveBeenLastCalledWith("opaque")
  expect(readSessionId()).toBeNull()
})
