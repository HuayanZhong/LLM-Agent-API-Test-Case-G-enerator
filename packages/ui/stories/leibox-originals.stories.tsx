import { useEffect, useRef, useState } from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, userEvent, waitFor, within } from "storybook/test"
import { Button } from "../src/components/button"
import { GlassSelect } from "../src/components/liquid-glass/glass-select"
import { mountPixelToggle } from "../src/lib/pixel-toggle/PixelToggleEngine.js"
import { turnGlassTheme } from "../src/lib/liquid-glass/theme-turn"

function OriginalControls() {
  const host = useRef<HTMLDivElement>(null)
  const [language, setLanguage] = useState<string | null>("zh-CN")
  useEffect(() => {
    if (!host.current) return
    const controller = mountPixelToggle(host.current, {
      checked: !document.documentElement.classList.contains("dark"),
      sound: false,
      onCheckedChange: (day) => {
        const button = controller.root.querySelector<HTMLButtonElement>("button") ?? undefined
        turnGlassTheme(day ? "light" : "dark", button, () => {
          document.documentElement.classList.toggle("dark", !day)
        })
      },
    })
    controller.root.querySelector("button")?.setAttribute("aria-label", "切换主题")
    return () => controller.destroy()
  }, [])
  return (
    <div className="flex w-96 flex-col items-center gap-6">
      <GlassSelect
        label="界面语言"
        options={[
          { value: "zh-CN", label: "中文" },
          { value: "en-US", label: "English" },
        ]}
        value={language}
        onValueChange={setLanguage}
      />
      <div ref={host} data-pixel-host="" className="w-full" />
    </div>
  )
}

const meta = {
  title: "UI/LeiBox Originals",
  component: OriginalControls,
  parameters: {
    layout: "centered",
    docs: {
      description: {
        component:
          "LeiBox 官方源码提供的液态玻璃选择器与 WebGL 像素开关。来源及兼容说明见各目录 SOURCE.md，玻璃渲染器为 MIT。",
      },
    },
  },
} satisfies Meta<typeof OriginalControls>
export default meta
type Story = StoryObj<typeof meta>
export const Interactive: Story = {
  name: "原版材质与交互",
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole("combobox", { name: "界面语言" }))
    await userEvent.keyboard("{ArrowDown}{Enter}")
    await expect(canvas.getByRole("combobox")).toHaveTextContent("English")
    await expect(canvas.getByRole("combobox")).toHaveAttribute("aria-expanded", "false")
  },
}

export const KeyboardTheme: Story = {
  name: "主题转场后连续键盘切换",
  play: async ({ canvasElement }) => {
    const initialDark = document.documentElement.classList.contains("dark")
    const button = () =>
      canvasElement
        .querySelector("[data-pixel-host]")
        ?.firstElementChild?.shadowRoot?.querySelector<HTMLButtonElement>("button")
    await waitFor(() => expect(button()).toBeTruthy())
    const control = button()!
    // 内核默认缩放保持原版 0.83；CSS、着色器与指针换算共用同一个值。
    await expect(getComputedStyle(control).transform).toBe("matrix(0.83, 0, 0, 0.83, 0, 0)")
    await expect(
      (control.getRootNode() as ShadowRoot).querySelector("[data-glass-renderer]"),
    ).toBeTruthy()
    control.focus()
    try {
      // 使用真实 Shadow DOM 和页面转场，不能用单测中的内核替身。
      for (const dark of [!initialDark, initialDark]) {
        await userEvent.keyboard(" ")
        await waitFor(() => expect(control.inert).toBe(true), { timeout: 1500 })
        await waitFor(
          () => expect(document.documentElement.classList.contains("dark")).toBe(dark),
          { timeout: 7000 },
        )
        await waitFor(() => expect(control.inert).toBe(false), { timeout: 7000 })
        await expect((control.getRootNode() as ShadowRoot).activeElement).toBe(control)
      }
    } finally {
      document.documentElement.classList.toggle("dark", initialDark)
    }
  },
}

export const CanvasFallback: Story = {
  name: "WebGL 不可用时仍可切换",
  beforeEach: () => {
    const getContext = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      type: string,
      ...options: unknown[]
    ) {
      if (type === "webgl2" || type === "webgl") return null
      return Reflect.apply(getContext, this, [type, ...options])
    }
    return () => {
      HTMLCanvasElement.prototype.getContext = getContext
    }
  },
  play: async ({ canvasElement }) => {
    const initialDark = document.documentElement.classList.contains("dark")
    const root = canvasElement.querySelector("[data-pixel-host]")!.firstElementChild!.shadowRoot!
    const control = root.querySelector<HTMLButtonElement>("button")!
    await expect(root.querySelector("[data-glass-renderer]")).toBeNull()
    const checked = control.getAttribute("aria-checked")
    try {
      await userEvent.click(control)
      await expect(control).toHaveAttribute("aria-checked", checked === "true" ? "false" : "true")
      await waitFor(
        () => expect(document.documentElement.classList.contains("dark")).toBe(!initialDark),
        { timeout: 7000 },
      )
      await waitFor(() => expect(control.inert).toBe(false), { timeout: 7000 })
    } finally {
      document.documentElement.classList.toggle("dark", initialDark)
    }
  },
}

function MountableControls() {
  const [mounted, setMounted] = useState(true)
  return (
    <div>
      <Button onClick={() => setMounted(!mounted)}>{mounted ? "卸载动效" : "重新挂载"}</Button>
      {mounted && <OriginalControls />}
    </div>
  )
}

export const DisposeAndRemount: Story = {
  name: "卸载释放 WebGL 后重新挂载",
  render: () => <MountableControls />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const host = canvasElement.querySelector("[data-pixel-host]")!
    const surface = host.firstElementChild!
    const gl = surface
      .shadowRoot!.querySelector<HTMLCanvasElement>(".pixel-glass")!
      .getContext("webgl2")!
    await expect(gl.isContextLost()).toBe(false)
    await userEvent.click(canvas.getByRole("button", { name: "卸载动效" }))
    await expect(surface.isConnected).toBe(false)
    await waitFor(() => expect(gl.isContextLost()).toBe(true))
    await userEvent.click(canvas.getByRole("button", { name: "重新挂载" }))
    const next = canvasElement.querySelector("[data-pixel-host]")!.firstElementChild!
    await expect(next).not.toBe(surface)
    await expect(next.shadowRoot!.querySelector("[data-glass-renderer]")).toBeTruthy()
  },
}
