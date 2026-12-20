import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { useTranslations } from "next-intl"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { LOCALE_STORAGE_KEY } from "@workspace/i18n"

import { LocaleProvider } from "@/providers/locale-provider"
import { LocaleToggle } from "@/components/locale-toggle"

import { chooseLocale } from "./test-utils"

vi.mock("next/navigation", () => ({
  usePathname: () => "/login/",
}))

function Probe() {
  const t = useTranslations("auth.login")
  return <p>{t("title")}</p>
}

beforeEach(() => {
  window.localStorage.clear()
  document.documentElement.lang = ""
})

describe("LocaleToggle", () => {
  it("下拉菜单标记当前语言", async () => {
    render(
      <LocaleProvider>
        <LocaleToggle />
        <Probe />
      </LocaleProvider>,
    )

    const trigger = screen.getByRole("combobox", { name: /切换语言/ })
    fireEvent.click(trigger)

    const zhItem = (await screen.findAllByText("中文")).find(
      (element) => element.getAttribute("role") === "option",
    )!
    expect(zhItem).toHaveAttribute("aria-selected", "true")
    expect(screen.getByText("English").closest('[role="option"]')).toHaveAttribute(
      "aria-selected",
      "false",
    )
  })

  it("选择英文后切换文案、文档语言并写入偏好", async () => {
    render(
      <LocaleProvider>
        <LocaleToggle />
        <Probe />
      </LocaleProvider>,
    )

    await chooseLocale("English")

    await waitFor(() => expect(screen.getByText("Sign in to the workspace")).toBeInTheDocument())
    expect(document.documentElement.lang).toBe("en-US")
    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe("en-US")
    expect(screen.getByRole("combobox", { name: /Switch language/ })).toBeInTheDocument()
    // 切换语言不改变 URL。
    expect(window.location.pathname).toBe("/")
  })
})
