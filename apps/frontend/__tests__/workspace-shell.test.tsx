import { fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import type {
  getSession as getSessionRequest,
  logout as logoutRequest,
} from "@/features/auth/api/auth-api"
import { saveSessionId } from "@/features/auth/api/session-storage"
import { LocaleProvider } from "@/providers/locale-provider"

import WorkspacePage from "@/app/workspace/page"

const { getSession, logout, router, navigation, theme } = vi.hoisted(() => ({
  getSession: vi.fn<typeof getSessionRequest>(),
  logout: vi.fn<typeof logoutRequest>(),
  router: {
    push: vi.fn<(path: string) => void>(),
    replace: vi.fn<(path: string) => void>(),
  },
  navigation: { searchParams: new URLSearchParams() },
  theme: { resolvedTheme: "light" as string | undefined },
}))

vi.mock("next/navigation", () => ({
  useRouter: () => router,
  usePathname: () => "/workspace/",
  useSearchParams: () => navigation.searchParams,
}))
vi.mock("next-themes", () => ({
  useTheme: () => ({ resolvedTheme: theme.resolvedTheme, setTheme: vi.fn<() => void>() }),
}))
vi.mock("@/features/auth/api/auth-api", () => ({
  getSession,
  logout,
  authStatus: (error: { status?: number }) => error.status,
}))

const USER = { id: "user", email: "tester@example.com" }

function renderReady(query = "") {
  navigation.searchParams = new URLSearchParams(query)
  return render(
    <LocaleProvider>
      <WorkspacePage />
    </LocaleProvider>,
  )
}

beforeEach(() => {
  vi.resetAllMocks()
  window.sessionStorage.clear()
  window.localStorage.clear()
  navigation.searchParams = new URLSearchParams()
  theme.resolvedTheme = "light"
  saveSessionId("opaque")
  getSession.mockResolvedValue({ sessionId: "opaque", user: USER })
})

describe("工作台外壳", () => {
  it("会话确认后渲染顶栏、分组导航与占位页", async () => {
    renderReady()

    expect(await screen.findByRole("heading", { level: 1, name: "概览" })).toBeInTheDocument()

    const topbar = screen.getByTestId("workspace-topbar")
    // 顶栏承担窗口标题栏区域：整条可拖拽，右侧为系统按钮留位。
    expect(topbar).toHaveClass("h-(--app-titlebar-height)", "[-webkit-app-region:drag]")
    expect(within(topbar).getByRole("button", { name: "切换空间：订单系统" })).toBeInTheDocument()
    expect(within(topbar).getByRole("combobox", { name: /切换语言/ })).toBeInTheDocument()
    expect(await within(topbar).findByRole("switch", { name: "切换主题" })).toBeInTheDocument()
    // 不显示产品名或自绘窗口按钮。
    expect(within(topbar).queryByText("接口测试用例辅助生成系统")).not.toBeInTheDocument()
    expect(
      within(topbar).queryByRole("button", { name: /最小化|最大化|关闭/ }),
    ).not.toBeInTheDocument()

    const sidebar = screen.getByRole("navigation", { name: "工作台导航" }).closest("aside")!
    // 导航按固定分组顺序排列，设置与退出登录位于侧栏底部。
    expect(
      within(sidebar)
        .getAllByRole("button")
        .map((button) => button.textContent),
    ).toEqual([
      "概览",
      "接口与场景",
      "测试流程",
      "测试任务",
      "测试报告",
      "业务规则",
      "正常现场",
      "知识库",
      "智能体",
      "工具集",
      "待办",
      "设置",
      "退出登录",
    ])
    for (const heading of ["测试工作", "知识与依据", "能力配置"]) {
      expect(within(sidebar).getByText(heading)).toBeInTheDocument()
    }
    expect(within(sidebar).getByRole("button", { name: "概览" })).toHaveAttribute(
      "aria-current",
      "page",
    )
    expect(within(sidebar).getByRole("button", { name: "设置" })).not.toHaveAttribute(
      "aria-current",
    )

    // 概览说明报告与正常现场的不同用途，不提供尚未接入的操作。
    const main = screen.getByRole("main")
    expect(within(main).getByText("订单系统 · 示例空间")).toBeInTheDocument()
    expect(within(main).getByRole("heading", { level: 1, name: "概览" })).toBeInTheDocument()
    expect(within(main).getByText("业务功能未接入")).toBeInTheDocument()
    expect(within(main).getByText("报告交付")).toBeInTheDocument()
    expect(within(main).getByText("现场复用")).toBeInTheDocument()
    expect(within(main).getByRole("button", { name: "准备资料" })).toHaveAttribute(
      "aria-pressed",
      "true",
    )
    expect(within(main).queryAllByRole("link")).toEqual([])
  })

  it("在概览选择人工确认只切换说明，打开关联页面才在当前空间导航", async () => {
    renderReady("space=payments&page=overview")
    const confirm = await screen.findByRole("button", { name: "人工确认" })
    fireEvent.click(confirm)
    expect(confirm).toHaveAttribute("aria-pressed", "true")
    expect(screen.getByText("核对执行范围和数据影响")).toBeInTheDocument()
    expect(router.push).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole("button", { name: "前往待办" }))
    expect(router.push).toHaveBeenCalledWith("/workspace/?space=payments&page=inbox")
  })

  it("占位页的进入动效被外层裁剪，切换页面不会闪出滚动条", async () => {
    renderReady()
    await screen.findByRole("heading", { level: 1, name: "概览" })

    const main = screen.getByRole("main")
    expect(main).toHaveClass("overflow-y-auto")
    // slide-in-from-bottom-1 会把内容下推 4px；外层必须裁剪，否则滚动容器会短暂多出 4px 而闪出滚动条。
    const animated = main.querySelector(".motion-safe\\:slide-in-from-bottom-1")
    expect(animated).not.toBeNull()
    expect(animated?.parentElement).toHaveClass("overflow-clip")
  })

  it("切换页面时占位页原地换文案，不重新挂载内容块", async () => {
    const view = renderReady("space=orders&page=overview")
    await screen.findByRole("heading", { level: 1, name: "概览" })
    const animated = screen.getByRole("main").querySelector(".motion-safe\\:slide-in-from-bottom-1")
    const main = screen.getByRole("main")
    main.scrollTop = 180

    navigation.searchParams = new URLSearchParams("space=orders&page=reports")
    view.rerender(
      <LocaleProvider>
        <WorkspacePage />
      </LocaleProvider>,
    )

    expect(await screen.findByRole("heading", { level: 1, name: "测试报告" })).toBeInTheDocument()
    expect(main.scrollTop).toBe(0)
    expect(within(main).getByText("结论与证据")).toBeInTheDocument()
    expect(within(main).queryByText("现场复用")).not.toBeInTheDocument()
    // 同一个节点继续沿用：不按页面加 key，否则进入动效会重播，整块内容位移 4px 看起来像振动。
    expect(screen.getByRole("main").querySelector(".motion-safe\\:slide-in-from-bottom-1")).toBe(
      animated,
    )
  })

  it("点击导航项切换到对应页面并带上空间参数", async () => {
    renderReady("space=users&page=overview")
    await screen.findByRole("heading", { level: 1, name: "概览" })

    fireEvent.click(screen.getByRole("button", { name: "测试报告" }))

    expect(router.push).toHaveBeenCalledWith("/workspace/?space=users&page=reports")
  })

  it("点击当前页面的导航项不重复导航", async () => {
    renderReady("space=users&page=overview")
    await screen.findByRole("heading", { level: 1, name: "概览" })

    fireEvent.click(screen.getByRole("button", { name: "概览" }))

    expect(router.push).not.toHaveBeenCalled()
  })

  it("深链直达对应空间与页面，选中态同步", async () => {
    renderReady("space=payments&page=reports")

    expect(await screen.findByRole("heading", { level: 1, name: "测试报告" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "切换空间：支付网关" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "测试报告" })).toHaveAttribute("aria-current", "page")
    expect(screen.getByRole("button", { name: "概览" })).not.toHaveAttribute("aria-current")
    expect(screen.getByText("支付网关 · 示例空间")).toBeInTheDocument()
    expect(router.push).not.toHaveBeenCalled()
  })

  it("未知参数回落到首个示例空间与概览", async () => {
    renderReady("space=ghost&page=ghost")

    expect(await screen.findByRole("heading", { level: 1, name: "概览" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "切换空间：订单系统" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "概览" })).toHaveAttribute("aria-current", "page")
    expect(router.replace).not.toHaveBeenCalled()
    expect(router.push).not.toHaveBeenCalled()
  })

  it("语言与主题入口位于顶栏右侧的 no-drag 区", async () => {
    renderReady()
    await screen.findByRole("heading", { level: 1, name: "概览" })

    const localeToggle = screen.getByRole("combobox", { name: /切换语言/ })
    const themeToggle = screen.getByRole("switch", { name: "切换主题" })
    const controls = localeToggle.closest("header")!.querySelector(".mr-3")!
    expect(controls).toHaveClass("[-webkit-app-region:no-drag]")
    expect(controls).toContainElement(themeToggle)
    expect(controls.parentElement).toHaveClass("bg-background")
    expect(controls).toHaveClass("mr-3")
  })
})

describe("空间切换", () => {
  it("输入法回车确认名称时阻止隐式提交，正常提交仍创建空间", async () => {
    renderReady()
    fireEvent.click(await screen.findByRole("button", { name: "新建空间" }))
    const name = await screen.findByLabelText("空间名称")
    fireEvent.change(name, { target: { value: "图书借阅" } })
    expect(fireEvent.keyDown(name, { key: "Enter", isComposing: true })).toBe(false)
    expect(router.push).not.toHaveBeenCalled()
    expect(screen.getByRole("dialog")).toBeInTheDocument()
    expect(fireEvent.keyDown(name, { key: "Enter", isComposing: false })).toBe(true)
    fireEvent.click(screen.getByRole("button", { name: "创建并进入" }))
    expect(router.push).toHaveBeenCalledOnce()
  })

  it("从搜索新建临时空间，切页沿用随机 ID，重新挂载后提示失效并回落概览", async () => {
    const view = renderReady("space=orders&page=reports")
    fireEvent.click(await screen.findByRole("button", { name: "切换空间：订单系统" }))
    fireEvent.change(await screen.findByRole("textbox", { name: "搜索空间" }), {
      target: { value: " 图书借阅 " },
    })
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "新建空间" }))
    const name = screen.getByLabelText("空间名称")
    expect(name).toHaveValue("图书借阅")
    fireEvent.change(screen.getByLabelText("项目说明（可选）"), {
      target: { value: "续借与逾期归还" },
    })
    fireEvent.click(screen.getByRole("button", { name: "创建并进入" }))
    const href = router.push.mock.calls[0]![0]
    expect(href).toMatch(/^\/workspace\/\?space=preview-[\da-f-]+&page=overview$/)
    navigation.searchParams = new URL(href, "http://localhost").searchParams
    view.rerender(
      <LocaleProvider>
        <WorkspacePage />
      </LocaleProvider>,
    )
    expect(screen.getByText("图书借阅 · 临时空间")).toBeInTheDocument()
    expect(screen.getByText("续借与逾期归还")).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "测试任务" }))
    expect(router.push).toHaveBeenLastCalledWith(href.replace("overview", "tasks"))
    view.unmount()
    renderReady(href.split("?")[1]!.replace("overview", "tasks"))
    expect(await screen.findByText(/临时空间已失效/)).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "概览" })).toBeInTheDocument()
    expect(screen.queryByText("续借与逾期归还")).not.toBeInTheDocument()
  })

  it("快捷新建校验空白、跨语言重名与长度，取消不跳页", async () => {
    renderReady()
    fireEvent.click(await screen.findByRole("button", { name: "新建空间" }))
    const submit = await screen.findByRole("button", { name: "创建并进入" })
    const name = screen.getByLabelText("空间名称")
    fireEvent.change(name, { target: { value: "   " } })
    fireEvent.click(submit)
    expect(name).toHaveAccessibleDescription("请输入空间名称。")
    fireEvent.change(name, { target: { value: "  ORDER system " } })
    expect(name).toHaveAccessibleDescription(/已有同名空间/)
    fireEvent.change(name, { target: { value: "长".repeat(41) } })
    expect(name).toHaveAccessibleDescription(/40/)
    fireEvent.change(name, { target: { value: "图书馆" } })
    const description = screen.getByLabelText("项目说明（可选）")
    fireEvent.change(description, { target: { value: "字".repeat(161) } })
    fireEvent.click(submit)
    expect(description).toHaveFocus()
    expect(description).toHaveAccessibleDescription(/160/)
    fireEvent.click(screen.getByRole("button", { name: "取消" }))
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    expect(router.push).not.toHaveBeenCalled()
  })

  it("展开空间列表，当前空间有选中标记与示例标注", async () => {
    renderReady("space=orders&page=overview")
    await screen.findByRole("heading", { level: 1, name: "概览" })

    fireEvent.click(screen.getByRole("button", { name: "切换空间：订单系统" }))

    const list = await screen.findByRole("list", { name: "示例空间" })
    const items = within(list).getAllByRole("button")
    expect(items.map((item) => item.getAttribute("aria-label"))).toEqual([
      "订单系统",
      "用户中心",
      "支付网关",
    ])
    expect(within(list).getByRole("button", { name: "订单系统" })).toHaveAttribute(
      "aria-current",
      "true",
    )
    expect(within(list).getByRole("button", { name: "用户中心" })).not.toHaveAttribute(
      "aria-current",
    )
    expect(screen.getByText("临时空间会在刷新或退出后清空。")).toBeInTheDocument()
  })

  it("搜索框按名称过滤，无匹配时给出提示", async () => {
    renderReady()
    await screen.findByRole("heading", { level: 1, name: "概览" })

    fireEvent.click(screen.getByRole("button", { name: "切换空间：订单系统" }))
    const search = await screen.findByRole("textbox", { name: "搜索空间" })

    fireEvent.change(search, { target: { value: "支付" } })
    const list = screen.getByRole("list", { name: "示例空间" })
    expect(
      within(list)
        .getAllByRole("button")
        .map((item) => item.getAttribute("aria-label")),
    ).toEqual(["支付网关"])

    fireEvent.change(search, { target: { value: "不存在" } })
    expect(screen.getByText("没有匹配的空间")).toBeInTheDocument()
    expect(within(list).queryAllByRole("button")).toEqual([])
  })

  it("中文输入法确认候选字时不切换空间，搜索结果唯一时回车进入该空间", async () => {
    renderReady("space=orders&page=flows")
    fireEvent.click(await screen.findByRole("button", { name: "切换空间：订单系统" }))
    const search = await screen.findByRole("textbox", { name: "搜索空间" })
    fireEvent.keyDown(search, { key: "Enter" })
    fireEvent.change(search, { target: { value: "支付" } })
    fireEvent.keyDown(search, { key: "Enter", isComposing: true })
    expect(router.push).not.toHaveBeenCalled()
    fireEvent.keyDown(search, { key: "Enter" })
    expect(router.push).toHaveBeenCalledWith("/workspace/?space=payments&page=overview")
    await waitFor(() => expect(search).not.toBeInTheDocument())

    fireEvent.click(screen.getByRole("button", { name: "切换空间：订单系统" }))
    expect(await screen.findByRole("textbox", { name: "搜索空间" })).toHaveValue("")
  })

  it("选择其他空间后回到该空间的概览并关闭列表", async () => {
    renderReady("space=orders&page=reports")
    await screen.findByRole("heading", { level: 1, name: "测试报告" })

    fireEvent.click(screen.getByRole("button", { name: "切换空间：订单系统" }))
    fireEvent.click(await screen.findByRole("button", { name: "用户中心" }))

    expect(router.push).toHaveBeenCalledWith("/workspace/?space=users&page=overview")
    await waitFor(() =>
      expect(screen.queryByRole("list", { name: "示例空间" })).not.toBeInTheDocument(),
    )
  })

  it("选择当前空间只关闭列表，不发起导航", async () => {
    renderReady("space=orders&page=overview")
    await screen.findByRole("heading", { level: 1, name: "概览" })

    fireEvent.click(screen.getByRole("button", { name: "切换空间：订单系统" }))
    const list = await screen.findByRole("list", { name: "示例空间" })
    fireEvent.click(within(list).getByRole("button", { name: "订单系统" }))

    expect(router.push).not.toHaveBeenCalled()
    await waitFor(() =>
      expect(screen.queryByRole("list", { name: "示例空间" })).not.toBeInTheDocument(),
    )
  })
})

describe("英文界面", () => {
  it("切换为英文后顶栏、导航、占位页与示例标注均显示英文", async () => {
    window.localStorage.setItem("interface-test-agent:locale", "en-US")
    renderReady("space=users&page=reports")

    expect(
      await screen.findByRole("heading", { level: 1, name: "Test reports" }),
    ).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Switch space: User center" })).toBeInTheDocument()
    expect(screen.getByRole("navigation", { name: "Workspace navigation" })).toBeInTheDocument()
    expect(screen.getByText("Testing")).toBeInTheDocument()
    expect(screen.getByText("Knowledge & evidence")).toBeInTheDocument()
    expect(screen.getByText("Capabilities")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Inbox" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Sign out" })).toBeInTheDocument()
    expect(screen.getByText("User center · Sample space")).toBeInTheDocument()
    expect(screen.getByText("Preview only")).toBeInTheDocument()
    expect(screen.getByText("Review and delivery")).toBeInTheDocument()
    expect(screen.getByRole("combobox", { name: /Switch language/ })).toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: "Switch space: User center" }))
    expect(await screen.findByRole("list", { name: "Sample spaces" })).toBeInTheDocument()
    expect(screen.getByRole("textbox", { name: "Search spaces" })).toBeInTheDocument()
    expect(
      screen.getByText("Temporary spaces disappear on refresh or sign-out."),
    ).toBeInTheDocument()
  })
})

describe("顶栏主题同步", () => {
  it("主题解析后同步系统按钮符号色", async () => {
    const setTitleBarTheme = vi.fn<(theme: "light" | "dark") => void>()
    Object.defineProperty(window, "desktop", {
      configurable: true,
      writable: true,
      value: {
        platform: "win32",
        versions: { electron: "45", chrome: "1", node: "24" },
        setTitleBarTheme,
      },
    })

    try {
      theme.resolvedTheme = "dark"
      renderReady()
      await screen.findByRole("heading", { level: 1, name: "概览" })
      expect(setTitleBarTheme).toHaveBeenCalledWith("dark")
      expect(screen.getByRole("switch", { name: "切换主题" }).closest(".mr-36")).toHaveClass(
        "mr-36",
      )
    } finally {
      delete (window as unknown as Record<string, unknown>).desktop
    }
  })

  it("浏览器预览没有桌面桥时顶栏仍正常渲染", async () => {
    renderReady()
    // 先等会话就绪：加载态与就绪态各有一个顶栏，就绪后前者会被替换。
    await screen.findByRole("heading", { level: 1, name: "概览" })
    expect(screen.getByTestId("workspace-topbar")).toBeInTheDocument()
  })
})
