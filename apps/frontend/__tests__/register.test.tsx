import { act, fireEvent, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import type { AuthSession } from "@workspace/types"

import { RegisterForm } from "@/features/auth/components/register-form"
import { CODE_RESEND_SECONDS } from "@/features/auth/lib/auth-constants"
import { REMEMBERED_EMAIL_KEY } from "@/features/auth/lib/remembered-email"

import { renderWithIntl } from "./test-utils"

// Toast 是 sonner 的副作用；测试只断言调用，不渲染真实 Toast 容器。
const toast = vi.hoisted(() => ({
  error: vi.fn<(message: string, options?: unknown) => void>(),
  success: vi.fn<(message: string, options?: unknown) => void>(),
}))

const api = vi.hoisted(() => ({
  requestSignupCode: vi.fn<() => Promise<void>>(),
  resendSignupCode: vi.fn<() => Promise<void>>(),
  verifySignupCode: vi.fn<() => Promise<AuthSession>>(),
  signupErrorCode: vi.fn<(error: unknown) => string | undefined>(),
  authStatus: vi.fn<(error: unknown) => number | undefined>(),
  authInvalidFields: (error: { fields?: string[] }) => error.fields ?? [],
  replace: vi.fn<(path: string) => void>(),
}))
vi.mock("@/features/auth/api/auth-api", () => api)
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: api.replace }) }))
vi.mock("sonner", () => ({ toast }))

async function sendCode() {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "发送验证码" }))
  })
}

function getForm() {
  return screen.getByRole("form", { name: "注册表单" })
}

function fill(email: string, password: string, code: string) {
  fireEvent.change(screen.getByLabelText("邮箱"), { target: { value: email } })
  fireEvent.change(screen.getByLabelText("设置密码"), { target: { value: password } })
  fireEvent.change(screen.getByLabelText("验证码"), { target: { value: code } })
}

/** 渲染并触发一次 409 重复邮箱，返回后可直接查询常驻提示。 */
async function sendDuplicateEmail() {
  api.requestSignupCode.mockRejectedValueOnce(new Error())
  api.signupErrorCode.mockReturnValueOnce("email_already_registered")
  renderWithIntl(<RegisterForm />)
  fill("tester@example.com", "123456", "")
  await sendCode()
}

beforeEach(() => {
  vi.resetAllMocks()
  api.requestSignupCode.mockResolvedValue(undefined)
  api.resendSignupCode.mockResolvedValue(undefined)
  api.verifySignupCode.mockResolvedValue({
    sessionId: "new-session",
    user: { id: "new", email: "tester@example.com" },
  })
  window.sessionStorage.clear()
  toast.error.mockClear()
  toast.success.mockClear()
  window.localStorage.clear()
  vi.useFakeTimers()
})

it("按当前语言展示 BFF 发码字段错误并恢复发送按钮", async () => {
  api.requestSignupCode.mockRejectedValueOnce({ fields: ["email"] })
  renderWithIntl(<RegisterForm />, { locale: "en-US" })
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "tester@example.com" } })
  fireEvent.change(screen.getByLabelText("Set password"), { target: { value: "password123" } })

  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Send code" }))
  })

  expect(screen.getByLabelText("Email")).toHaveAttribute("aria-invalid", "true")
  expect(screen.getByLabelText("Verification code")).toHaveAttribute("aria-invalid", "false")
  expect(screen.getByText("Enter a valid email address")).toBeInTheDocument()
  expect(screen.getByRole("button", { name: "Send code" })).toBeEnabled()
})

afterEach(() => {
  vi.useRealTimers()
  window.localStorage.clear()
})

describe("RegisterForm", () => {
  it("渲染邮箱、密码、验证码、发送按钮与登录入口", () => {
    renderWithIntl(<RegisterForm />)

    expect(screen.getByLabelText("邮箱")).toBeInTheDocument()
    expect(screen.getByLabelText("设置密码")).toBeInTheDocument()
    expect(screen.getByLabelText("验证码")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "发送验证码" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "注册" })).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "返回登录" }).getAttribute("href")).toMatch(
      /^\/login\/?$/,
    )
  })

  it("空提交显示字段错误、Toast 汇总并聚焦邮箱", () => {
    renderWithIntl(<RegisterForm />)

    fireEvent.submit(getForm())

    expect(screen.getByText("请输入邮箱")).toBeInTheDocument()
    expect(screen.queryByText("请输入密码")).not.toBeInTheDocument()
    expect(screen.getByText("请输入验证码")).toBeInTheDocument()
    expect(screen.getByLabelText("邮箱")).toHaveFocus()
    expect(screen.getByLabelText("邮箱")).toHaveAccessibleDescription("请输入邮箱")
    expect(toast.error).toHaveBeenCalledWith("请检查注册信息", {
      description: "邮箱、验证码或密码未通过校验，请按提示修改。",
    })
  })

  it("邮箱无效时不能发送验证码", () => {
    renderWithIntl(<RegisterForm />)
    fireEvent.change(screen.getByLabelText("邮箱"), { target: { value: "tester" } })

    fireEvent.click(screen.getByRole("button", { name: "发送验证码" }))

    expect(screen.getByText("请输入有效邮箱")).toBeInTheDocument()
    expect(screen.getByLabelText("邮箱")).toHaveFocus()
    expect(toast.error).toHaveBeenCalledWith("请先填写有效邮箱", expect.any(Object))
    expect(toast.success).not.toHaveBeenCalled()
  })

  it("未发码时也检查验证码格式，通过后可直接验证", async () => {
    renderWithIntl(<RegisterForm />)
    fireEvent.change(screen.getByLabelText("邮箱"), { target: { value: "tester@example.com" } })
    fireEvent.change(screen.getByLabelText("验证码"), { target: { value: "123456" } })

    fireEvent.submit(getForm())

    expect(screen.getByText("请输入 8 位数字验证码")).toBeInTheDocument()
    expect(api.verifySignupCode).not.toHaveBeenCalled()

    fireEvent.change(screen.getByLabelText("验证码"), { target: { value: "01234567" } })
    await act(async () => {
      fireEvent.submit(getForm())
    })
    expect(api.requestSignupCode).not.toHaveBeenCalled()
    expect(api.verifySignupCode).toHaveBeenCalledWith(
      "tester@example.com",
      "01234567",
      expect.any(AbortSignal),
    )
    expect(api.replace).toHaveBeenCalledWith("/workspace/")
  })

  it("申请需要邮箱与密码，发送成功后锁定密码并清空旧验证码", async () => {
    renderWithIntl(<RegisterForm />)
    fill("tester@example.com", "", "01234567")
    await sendCode()
    expect(api.requestSignupCode).not.toHaveBeenCalled()
    expect(screen.getByLabelText("设置密码")).toHaveFocus()

    fill("tester@example.com", "123456", "01234567")
    await sendCode()
    expect(api.requestSignupCode).toHaveBeenCalledWith(
      "tester@example.com",
      "123456",
      expect.any(AbortSignal),
    )
    expect(screen.getByLabelText("设置密码")).toBeDisabled()
    expect(screen.getByLabelText("验证码")).toHaveValue("")
  })

  it("发送验证码后进入冷却倒计时，归零后恢复可点击", async () => {
    renderWithIntl(<RegisterForm />)
    fill("tester@example.com", "123456", "")
    await sendCode()

    expect(toast.success).toHaveBeenCalledWith("已提交验证码请求", {
      description:
        "如果此邮箱可以注册，请查收邮件并输入 8 位验证码。已有账号？请返回登录页直接登录。",
    })

    expect(screen.getByRole("button", { name: `${CODE_RESEND_SECONDS}s 后重发` })).toBeDisabled()

    act(() => {
      vi.advanceTimersByTime(1000)
    })
    expect(
      screen.getByRole("button", { name: `${CODE_RESEND_SECONDS - 1}s 后重发` }),
    ).toBeDisabled()

    // 模拟窗口休眠，时钟继续走，期间没有逐秒回调。
    vi.setSystemTime(Date.now() + CODE_RESEND_SECONDS * 1000)
    act(() => vi.advanceTimersByTime(1000))

    expect(screen.getByRole("button", { name: "发送验证码" })).toBeEnabled()

    // 归零后必须停止倒计时；再推进时间不应回到“Ns 后重发”。
    act(() => {
      vi.advanceTimersByTime(5000)
    })
    expect(screen.getByRole("button", { name: "发送验证码" })).toBeEnabled()
    await sendCode()
    expect(api.resendSignupCode).toHaveBeenCalledWith("tester@example.com", expect.any(AbortSignal))
  })

  it("验证码格式错误时聚焦验证码", () => {
    renderWithIntl(<RegisterForm />)
    fireEvent.change(screen.getByLabelText("邮箱"), { target: { value: "tester@example.com" } })
    fireEvent.click(screen.getByRole("button", { name: "发送验证码" }))
    fireEvent.change(screen.getByLabelText("设置密码"), { target: { value: "123456" } })
    fireEvent.change(screen.getByLabelText("验证码"), { target: { value: "123456" } })

    fireEvent.submit(getForm())

    expect(screen.getByText("请输入 8 位数字验证码")).toBeInTheDocument()
    expect(screen.getByLabelText("验证码")).toHaveAccessibleDescription("请输入 8 位数字验证码")
    expect(screen.getByLabelText("验证码")).toHaveFocus()
  })

  it("提交时邮箱格式错误会聚焦邮箱", () => {
    renderWithIntl(<RegisterForm />)
    fill("tester", "123456", "01234567")

    fireEvent.submit(getForm())

    expect(screen.getByText("请输入有效邮箱")).toBeInTheDocument()
    expect(screen.getByLabelText("邮箱")).toHaveFocus()
    expect(toast.error).toHaveBeenCalledWith("请检查注册信息", {
      description: "邮箱、验证码或密码未通过校验，请按提示修改。",
    })
  })

  it("首次发码时密码过短会聚焦密码", () => {
    renderWithIntl(<RegisterForm />)
    fireEvent.change(screen.getByLabelText("邮箱"), { target: { value: "tester@example.com" } })
    fireEvent.change(screen.getByLabelText("设置密码"), { target: { value: "12345" } })
    fireEvent.click(screen.getByRole("button", { name: "发送验证码" }))

    expect(screen.getByText("密码至少 6 位")).toBeInTheDocument()
    expect(screen.getByLabelText("设置密码")).toHaveAccessibleDescription("密码至少 6 位")
    expect(screen.getByLabelText("设置密码")).toHaveFocus()
  })

  it("验证成功直接进入工作台，重复提交只验证一次", async () => {
    renderWithIntl(<RegisterForm />)
    fill("tester@example.com", "123456", "")
    await sendCode()
    fireEvent.change(screen.getByLabelText("验证码"), { target: { value: "01234567" } })
    fireEvent.submit(getForm())
    expect(screen.getByRole("button", { name: /正在注册/ })).toBeDisabled()
    await act(async () => {
      fireEvent.submit(getForm())
    })
    expect(api.verifySignupCode).toHaveBeenCalledExactlyOnceWith(
      "tester@example.com",
      "01234567",
      expect.any(AbortSignal),
    )
    expect(api.replace).toHaveBeenCalledWith("/workspace/")
    expect(window.sessionStorage.getItem("interface-test-agent:session-id")).toBe("new-session")
    expect(toast.success).toHaveBeenCalledWith("注册成功，已登录")
    expect(window.localStorage.length).toBe(0)
  })

  it("验证码过期后保留表单并允许重新验证", async () => {
    api.verifySignupCode.mockRejectedValueOnce(new Error())
    api.authStatus.mockReturnValueOnce(400)
    renderWithIntl(<RegisterForm />)
    fill("tester@example.com", "123456", "")
    await sendCode()
    fireEvent.change(screen.getByLabelText("验证码"), { target: { value: "01234567" } })
    await act(async () => {
      fireEvent.submit(getForm())
    })
    expect(toast.error).toHaveBeenCalledWith("验证码无效或已过期，请核对或重发。")
    expect(screen.getByLabelText("验证码")).toHaveValue("01234567")
    expect(screen.getByRole("button", { name: "注册" })).toBeEnabled()
    expect(api.replace).not.toHaveBeenCalled()
  })

  it("根据 BFF 返回的公开错误码提示密码要求", async () => {
    api.requestSignupCode.mockRejectedValueOnce(new Error())
    api.signupErrorCode.mockReturnValueOnce("weak_password")
    renderWithIntl(<RegisterForm />)
    fill("tester@example.com", "123456", "")
    await sendCode()
    expect(toast.error).toHaveBeenCalledWith("密码不符合注册要求，请更换密码后重试。")
    expect(screen.getByRole("button", { name: "发送验证码" })).toBeEnabled()
  })

  it("发送失败时保留表单并允许重试", async () => {
    api.requestSignupCode.mockRejectedValueOnce(new Error())
    api.authStatus.mockReturnValueOnce(429)
    renderWithIntl(<RegisterForm />)
    fill("tester@example.com", "123456", "")
    await sendCode()
    expect(toast.error).toHaveBeenCalledWith("请求过于频繁，请稍后重试。")
    expect(screen.getByRole("button", { name: "发送验证码" })).toBeEnabled()
    expect(screen.getByLabelText("设置密码")).toBeEnabled()
  })

  it("重复邮箱时展示常驻提示并保持密码可编辑", async () => {
    await sendDuplicateEmail()

    expect(toast.error).toHaveBeenCalledWith("该邮箱已注册", {
      description: "该邮箱已注册，请直接登录。",
    })
    expect(screen.getByRole("alert")).toHaveTextContent("该邮箱已注册")
    expect(screen.getByRole("link", { name: "去登录" }).getAttribute("href")).toMatch(
      /^\/login\/?$/,
    )
    expect(screen.getByLabelText("设置密码")).toBeEnabled()
    expect(screen.getByRole("button", { name: "发送验证码" })).toBeDisabled()
    expect(toast.success).not.toHaveBeenCalled()
  })

  it("重复邮箱去登录前保存邮箱供登录页回填", async () => {
    await sendDuplicateEmail()

    // 用修饰键绕过 Next Link 的客户端导航，只验证点击副作用。
    fireEvent.click(screen.getByRole("link", { name: "去登录" }), { ctrlKey: true })

    expect(window.localStorage.getItem(REMEMBERED_EMAIL_KEY)).toBe("tester@example.com")
  })

  it("修改邮箱清空重复邮箱提示", async () => {
    await sendDuplicateEmail()
    expect(screen.getByRole("alert")).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText("邮箱"), { target: { value: "other@example.com" } })

    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: "发送验证码" })).toBeEnabled()
  })

  it("首次提交后修改输入会重新校验", async () => {
    renderWithIntl(<RegisterForm />)
    fireEvent.submit(getForm())
    expect(screen.getByText("请输入邮箱")).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText("邮箱"), {
      target: { value: "tester@example.com" },
    })
    fireEvent.change(screen.getByLabelText("设置密码"), { target: { value: "123456" } })
    await sendCode()
    fireEvent.change(screen.getByLabelText("验证码"), { target: { value: "01234567" } })

    expect(screen.queryByText("请输入邮箱")).not.toBeInTheDocument()
    expect(screen.queryByText("请输入验证码")).not.toBeInTheDocument()
  })

  it("修改邮箱清空验证码并解除密码锁定", async () => {
    renderWithIntl(<RegisterForm />)
    fill("first@example.com", "123456", "")
    await sendCode()
    fireEvent.change(screen.getByLabelText("验证码"), { target: { value: "01234567" } })
    fireEvent.change(screen.getByLabelText("邮箱"), { target: { value: "second@example.com" } })
    expect(screen.getByLabelText("验证码")).toHaveValue("")
    expect(screen.getByLabelText("设置密码")).toBeEnabled()
    expect(screen.getByRole("button", { name: "发送验证码" })).toBeEnabled()
  })

  it("验证已有验证码时只聚焦无效的验证码", () => {
    renderWithIntl(<RegisterForm />)
    fill("tester@example.com", "12345", "12345")

    fireEvent.submit(getForm())

    expect(screen.getByLabelText("验证码")).toHaveFocus()
  })

  it("卸载时取消请求并清理倒计时", async () => {
    const { unmount } = renderWithIntl(<RegisterForm />)
    fill("tester@example.com", "123456", "")
    await sendCode()
    fireEvent.change(screen.getByLabelText("验证码"), { target: { value: "01234567" } })
    api.verifySignupCode.mockImplementationOnce(() => new Promise(() => {}))
    fireEvent.submit(getForm())
    unmount()
    expect(vi.getTimerCount()).toBe(0)
  })
})
