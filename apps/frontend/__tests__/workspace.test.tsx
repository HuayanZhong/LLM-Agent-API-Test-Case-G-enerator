import { fireEvent, screen, waitFor } from "@testing-library/react"
import { beforeEach, expect, it, vi } from "vitest"
import WorkspacePage from "@/app/workspace/page"
import type {
  getSession as getSessionRequest,
  logout as logoutRequest,
} from "@/features/auth/api/auth-api"
import { readSessionId, saveSessionId } from "@/features/auth/api/session-storage"
import { renderWithIntl } from "./test-utils"

const { getSession, logout, router } = vi.hoisted(() => ({
  getSession: vi.fn<typeof getSessionRequest>(),
  logout: vi.fn<typeof logoutRequest>(),
  router: { replace: vi.fn<(path: string) => void>() },
}))
vi.mock("next/navigation", () => ({ useRouter: () => router }))
vi.mock("@/features/auth/api/auth-api", () => ({
  getSession,
  logout,
  authStatus: (error: { status?: number }) => error.status,
}))

beforeEach(() => {
  vi.resetAllMocks()
  window.sessionStorage.clear()
})

it("没有会话时直接返回登录页", () => {
  renderWithIntl(<WorkspacePage />)
  expect(router.replace).toHaveBeenCalledWith("/login/")
  expect(getSession).not.toHaveBeenCalled()
})

it("会话过期时清除 ID 并返回登录页", async () => {
  saveSessionId("opaque")
  getSession.mockRejectedValue({ status: 401 })
  renderWithIntl(<WorkspacePage />)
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
  renderWithIntl(<WorkspacePage />)
  expect(screen.getByRole("status")).toBeInTheDocument()
  expect(await screen.findByRole("alert")).toHaveTextContent("暂时无法确认会话")
  expect(readSessionId()).toBe("opaque")
  expect(screen.queryByText("test@example.com")).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole("button", { name: "重试" }))
  expect(await screen.findByText("test@example.com")).toBeInTheDocument()
  expect(getSession).toHaveBeenLastCalledWith("opaque", expect.any(AbortSignal))

  fireEvent.click(screen.getByRole("button", { name: "退出登录" }))
  expect(screen.getByRole("button", { name: "正在退出…" })).toBeDisabled()
  expect(await screen.findByRole("alert")).toHaveTextContent("退出未完成")
  expect(readSessionId()).toBe("opaque")
  fireEvent.click(screen.getByRole("button", { name: "退出登录" }))
  await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/login/"))
  expect(logout).toHaveBeenLastCalledWith("opaque")
  expect(readSessionId()).toBeNull()
})
