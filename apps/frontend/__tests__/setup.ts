import "@testing-library/jest-dom/vitest"
import { cleanup } from "@testing-library/react"
import { afterEach, vi } from "vitest"

// jsdom 不实现 matchMedia，next-themes 在挂载时会读取它。
if (!window.matchMedia) {
  window.matchMedia = (query: string) =>
    ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }) as MediaQueryList
}

// jsdom 不实现 ResizeObserver，Radix Checkbox 的尺寸观测需要它。
if (!globalThis.ResizeObserver) {
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
}

// globals 关闭后 RTL 不会再自动 cleanup，这里显式注册。
afterEach(() => cleanup())

// jsdom 不提供 WebGL 和可见性生命周期。这里替代渲染内核，真实材质与拖拽由 Chromium 验收。
vi.mock("@workspace/ui/lib/pixel-toggle/PixelToggleEngine.js", () => ({
  mountPixelToggle(
    target: HTMLElement,
    options: { checked?: boolean; onCheckedChange?: (checked: boolean) => void },
  ) {
    const button = document.createElement("button")
    button.setAttribute("role", "switch")
    let checked = !!options.checked
    button.setAttribute("aria-checked", String(checked))
    button.onclick = () => {
      checked = !checked
      button.setAttribute("aria-checked", String(checked))
      options.onCheckedChange?.(checked)
    }
    target.appendChild(button)
    return {
      root: target,
      update(next: { checked?: boolean }) {
        if (typeof next.checked === "boolean") {
          checked = next.checked
          button.setAttribute("aria-checked", String(checked))
        }
      },
      destroy() {
        button.remove()
      },
    }
  },
}))
vi.mock("@workspace/ui/lib/liquid-glass/theme-turn", () => ({
  warmThemeSweep() {},
  turnGlassTheme(_next: string, _control: unknown, change: () => void) {
    change()
  },
}))

// UI SDK 等待离场动画，jsdom 没有 Web Animations。
if (!Element.prototype.getAnimations) Element.prototype.getAnimations = () => []
