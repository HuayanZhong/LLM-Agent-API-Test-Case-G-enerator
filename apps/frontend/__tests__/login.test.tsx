import { act, fireEvent, screen, waitFor } from "@testing-library/react"
import { renderToString } from "react-dom/server"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { LoginForm } from "@/features/auth/components/forms/login-form"
import { REMEMBERED_EMAIL_KEY } from "@/features/auth/lib/auth-constants"
import type { login as loginRequest } from "@/features/auth/api/auth-api"

import { IntlTestProvider, renderWithIntl } from "./test-utils"

const { login, replace, toast } = vi.hoisted(() => ({
  login: vi.fn<typeof loginRequest>(),
  replace: vi.fn<(path: string) => void>(),
  toast: {
    error: vi.fn<(message: string, options?: unknown) => void>(),
    success: vi.fn<(message: string) => void>(),
  },
}))
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }))
vi.mock("sonner", () => ({ toast }))
vi.mock("@/features/auth/api/auth-api", () => ({
  login,
  authStatus: (error: { status?: number }) => error.status,
  authInvalidFields: (error: { fields?: string[] }) => error.fields ?? [],
}))

function getForm() {
  return screen.getByRole("form", { name: "登录表单" })
}

function fill(email: string, password: string) {
  fireEvent.change(screen.getByLabelText("邮箱"), { target: { value: email } })
  fireEvent.change(screen.getByLabelText("密码"), { target: { value: password } })
}

beforeEach(() => {
  vi.clearAllMocks()
  login.mockReset().mockResolvedValue({
    sessionId: "session-id",
    user: { id: "user", email: "tester@example.com" },
  })
  window.localStorage.clear()
  window.sessionStorage.clear()
})

describe("LoginForm", () => {
  it("把 BFF 的可识别字段错误显示在对应输入框并允许重试", async () => {
    login.mockRejectedValueOnce({ status: 400, fields: ["password", "unknown"] })
    renderWithIntl(<LoginForm />)
    fill("tester@example.com", "password123")

    fireEvent.submit(getForm())

    expect(await screen.findByText("请输入有效密码")).toBeInTheDocument()
    expect(screen.getByLabelText("密码")).toHaveFocus()
    expect(screen.getByRole("button", { name: "登录" })).toBeEnabled()
    fireEvent.submit(getForm())
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/workspace/"))
  })

  it("渲染邮箱、密码、登录按钮与注册入口", () => {
    renderWithIntl(<LoginForm />)

    expect(screen.getByLabelText("邮箱")).toBeInTheDocument()
    expect(screen.getByLabelText("密码")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "登录" })).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "去注册" }).getAttribute("href")).toMatch(
      /^\/register\/?$/,
    )
  })

  it("空提交显示字段错误、Toast 汇总并聚焦邮箱", () => {
    renderWithIntl(<LoginForm />)

    fireEvent.submit(getForm())

    expect(screen.getByText("请输入邮箱")).toBeInTheDocument()
    expect(screen.getByText("请输入密码")).toBeInTheDocument()
    expect(screen.getByLabelText("邮箱")).toHaveAttribute("aria-invalid", "true")
    expect(screen.getByLabelText("邮箱")).toHaveAccessibleDescription("请输入邮箱")
    expect(screen.getByLabelText("密码")).toHaveAccessibleDescription("请输入密码")
    expect(screen.getByLabelText("邮箱")).toHaveFocus()
    expect(toast.error).toHaveBeenCalledWith("请检查登录信息", {
      description: "邮箱或密码未通过校验，请按提示修改。",
    })
  })

  it("邮箱格式错误与短密码同时显示", () => {
    renderWithIntl(<LoginForm />)
    fill("tester", "12345")

    fireEvent.submit(getForm())

    expect(screen.getByText("请输入有效邮箱")).toBeInTheDocument()
    expect(screen.getByText("密码至少 6 位")).toBeInTheDocument()
    expect(screen.getByLabelText("邮箱")).toHaveFocus()
  })

  it("首次提交后修改输入会重新校验", () => {
    renderWithIntl(<LoginForm />)
    fireEvent.submit(getForm())
    expect(screen.getByText("请输入邮箱")).toBeInTheDocument()

    fill("tester@example.com", "123456")

    expect(screen.queryByText("请输入邮箱")).not.toBeInTheDocument()
    expect(screen.queryByText("请输入密码")).not.toBeInTheDocument()
  })

  it("只有密码错误时聚焦密码", () => {
    renderWithIntl(<LoginForm />)
    fireEvent.change(screen.getByLabelText("邮箱"), {
      target: { value: "tester@example.com" },
    })

    fireEvent.submit(getForm())

    expect(screen.getByText("请输入密码")).toBeInTheDocument()
    expect(screen.getByLabelText("密码")).toHaveFocus()
  })

  it("切换密码显隐不改变输入值", () => {
    renderWithIntl(<LoginForm />)
    const password = screen.getByLabelText("密码")
    fireEvent.change(password, { target: { value: "secret" } })

    expect(password).toHaveAttribute("type", "password")

    fireEvent.click(screen.getByRole("button", { name: "显示密码" }))
    expect(password).toHaveAttribute("type", "text")
    expect(password).toHaveValue("secret")

    fireEvent.click(screen.getByRole("button", { name: "隐藏密码" }))
    expect(password).toHaveAttribute("type", "password")
    expect(password).toHaveValue("secret")
  })

  it("登录成功后保存会话与邮箱并跳转", async () => {
    renderWithIntl(<LoginForm />)
    fill("tester@example.com", "123456")
    fireEvent.click(screen.getByRole("checkbox", { name: "记住邮箱" }))
    fireEvent.submit(getForm())
    expect(screen.getByRole("button", { name: /正在登录/ })).toBeDisabled()
    fireEvent.submit(getForm())
    expect(login).toHaveBeenCalledTimes(1)
    expect(login).toHaveBeenCalledWith("tester@example.com", "123456", expect.any(AbortSignal))
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/workspace/"))
    expect(toast.success).toHaveBeenCalledWith("登录成功")
    expect(window.localStorage.getItem(REMEMBERED_EMAIL_KEY)).toBe("tester@example.com")
    expect(window.localStorage.length).toBe(1)
    expect(window.sessionStorage.getItem("interface-test-agent:session-id")).toBe("session-id")
    expect(window.sessionStorage.length).toBe(1)
  })

  it.each([
    [401, "邮箱或密码错误。"],
    [403, "请先验证邮箱。"],
    [429, "请求过于频繁，请稍后重试。"],
    [undefined, "暂时无法连接认证服务，请重试。"],
  ])("登录失败 %s 后保留输入并允许重试", async (status, message) => {
    login.mockRejectedValueOnce({ status })
    renderWithIntl(<LoginForm />)
    fill("tester@example.com", "123456")
    fireEvent.submit(getForm())
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(message))
    expect(screen.getByLabelText("密码")).toHaveValue("123456")
    expect(replace).not.toHaveBeenCalled()
    fireEvent.submit(getForm())
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/workspace/"))
  })

  it("未勾选时立即清除已保存邮箱，校验失败也不会写回", async () => {
    window.localStorage.setItem(REMEMBERED_EMAIL_KEY, "saved@example.com")
    renderWithIntl(<LoginForm />)

    expect(screen.getByLabelText("邮箱")).toHaveValue("saved@example.com")
    const remember = screen.getByRole("checkbox", { name: "记住邮箱" })
    expect(remember).toHaveAttribute("aria-checked", "true")

    fireEvent.click(remember)

    // 取消勾选即清除；当前输入保留，避免用户看到邮箱被一起清空。
    expect(window.localStorage.getItem(REMEMBERED_EMAIL_KEY)).toBeNull()
    expect(screen.getByLabelText("邮箱")).toHaveValue("saved@example.com")

    fireEvent.change(screen.getByLabelText("密码"), { target: { value: "12345" } })
    fireEvent.submit(getForm())
    expect(screen.getByText("密码至少 6 位")).toBeInTheDocument()
    expect(window.localStorage.getItem(REMEMBERED_EMAIL_KEY)).toBeNull()

    fireEvent.change(screen.getByLabelText("密码"), { target: { value: "123456" } })
    fireEvent.submit(getForm())
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/workspace/"))

    expect(window.localStorage.getItem(REMEMBERED_EMAIL_KEY)).toBeNull()
  })

  it("卸载时取消提交并忽略延迟响应", async () => {
    const { promise, resolve } = Promise.withResolvers<Awaited<ReturnType<typeof loginRequest>>>()
    login.mockReturnValueOnce(promise)
    const { unmount } = renderWithIntl(<LoginForm />)
    fill("tester@example.com", "123456")
    fireEvent.submit(getForm())
    unmount()
    expect(login.mock.calls[0]?.[2].aborted).toBe(true)
    await act(async () =>
      resolve({ sessionId: "late", user: { id: "user", email: "tester@example.com" } }),
    )
    expect(replace).not.toHaveBeenCalled()
    expect(window.sessionStorage.length).toBe(0)
  })

  it("服务端渲染不读取本地邮箱", () => {
    window.localStorage.setItem(REMEMBERED_EMAIL_KEY, "server@example.com")

    // 静态导出的首屏必须稳定；如果服务端快照读 localStorage，会与客户端 HTML 不一致。
    const html = renderToString(
      <IntlTestProvider>
        <LoginForm />
      </IntlTestProvider>,
    )

    expect(html).toContain("登录工作台")
    expect(html).not.toContain("server@example.com")
  })
})
