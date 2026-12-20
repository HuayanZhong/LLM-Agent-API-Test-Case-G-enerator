"use client"

import { useEffect, useRef } from "react"
import { useTranslations } from "next-intl"
import { useTheme } from "next-themes"
import { mountPixelToggle } from "@workspace/ui/lib/pixel-toggle/PixelToggleEngine.js"
import { turnGlassTheme, warmThemeSweep } from "@workspace/ui/lib/liquid-glass/theme-turn"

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
      onCheckedChange: (day) => {
        const button =
          instance.current?.root.querySelector<HTMLButtonElement>("button") ?? undefined
        turnGlassTheme(day ? "light" : "dark", button, () => commit.current(day ? "light" : "dark"))
      },
    })
    instance.current = control
    // 仅调整预览场景的留白。原版像素、折射、弹簧和光带常量保持不变。
    const style = document.createElement("style")
    style.textContent =
      ".pixel-switch{transform:scale(.94)}.pixel-scene{background:transparent}.pixel-scene:not([data-glass-renderer]) .pixel-switch{background:color-mix(in srgb,var(--track-bottom) 12%,transparent);box-shadow:inset 0 0 0 .35rem color-mix(in srgb,var(--track-edge) 16%,transparent)}"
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
