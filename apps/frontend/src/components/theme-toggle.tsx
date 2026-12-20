"use client"

import { useEffect, useRef } from "react"
import { useTranslations } from "next-intl"
import { useTheme } from "next-themes"
import { mountPixelToggle } from "@workspace/ui/lib/pixel-toggle/PixelToggleEngine.js"
import { turnGlassTheme, warmThemeSweep } from "@workspace/ui/lib/liquid-glass/theme-turn"

// 标题栏只有 32px 高，轨道放大到 0.94；内核默认 0.83 留给原版预览。
const TITLEBAR_SWITCH_SCALE = 0.94

function ThemeToggle() {
  const t = useTranslations("common")
  const { resolvedTheme, setTheme } = useTheme()
  const host = useRef<HTMLDivElement>(null)
  const instance = useRef<ReturnType<typeof mountPixelToggle> | null>(null)
  // 回调总是使用最新 provider，避免外部主题变化重建 WebGL 上下文。
  const commit = useRef(setTheme)
  useEffect(() => {
    commit.current = setTheme
  }, [setTheme])

  useEffect(() => {
    if (!host.current) return
    const control = mountPixelToggle(host.current, {
      checked: !document.documentElement.classList.contains("dark"),
      sound: false,
      scale: TITLEBAR_SWITCH_SCALE,
      onCheckedChange: (day) => {
        const button =
          instance.current?.root.querySelector<HTMLButtonElement>("button") ?? undefined
        turnGlassTheme(day ? "light" : "dark", button, () => commit.current(day ? "light" : "dark"))
      },
    })
    instance.current = control
    // 只移除演示场景底色并降低回退路径的轨道对比；缩放由 scale 选项同时驱动 CSS 与 WebGL。
    const style = document.createElement("style")
    style.textContent =
      ".pixel-scene{background:transparent}.pixel-scene:not([data-glass-renderer]) .pixel-switch{background:color-mix(in srgb,var(--track-bottom) 12%,transparent);box-shadow:inset 0 0 0 .35rem color-mix(in srgb,var(--track-edge) 16%,transparent)}"
    control.root.appendChild(style)
    return () => {
      control.destroy()
      instance.current = null
    }
  }, [])

  useEffect(() => {
    instance.current?.update({ checked: resolvedTheme !== "dark" })
  }, [resolvedTheme])

  useEffect(() => {
    instance.current?.root.querySelector("button")?.setAttribute("aria-label", t("switchTheme"))
  }, [t])

  return (
    <div
      ref={host}
      className="titlebar-pixel-toggle shrink-0 [-webkit-app-region:no-drag]"
      onPointerEnter={warmThemeSweep}
      onFocus={warmThemeSweep}
    />
  )
}

export { ThemeToggle }
