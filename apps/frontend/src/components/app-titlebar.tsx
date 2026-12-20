"use client"

import { useEffect, useSyncExternalStore } from "react"
import { cn } from "@workspace/ui/lib/utils"
import { useTheme } from "next-themes"

import { LocaleToggle } from "./locale-toggle"
import { ThemeToggle } from "./theme-toggle"

// preload 在页面加载前完成，平台在当前窗口内不变。预渲染时先为系统按钮留位。
const subscribePlatform = () => () => {}
const hasWindowControls = () => window.desktop?.platform === "win32"
const reserveDuringPrerender = () => true

/** 两种标题栏共用控件和主题同步，只有 Windows 桌面壳占用右侧窗口区域。 */
function TitlebarControls() {
  const reserve = useSyncExternalStore(subscribePlatform, hasWindowControls, reserveDuringPrerender)
  const { resolvedTheme } = useTheme()

  useEffect(() => {
    // 主题由 next-themes 解析成 light / dark；空值（首帧或 system 未解析）不发送。
    if (resolvedTheme === "light" || resolvedTheme === "dark") {
      window.desktop?.setTitleBarTheme?.(resolvedTheme)
    }
  }, [resolvedTheme])

  return (
    <div
      className={cn(
        "flex items-center gap-2 [-webkit-app-region:no-drag]",
        reserve ? "mr-36" : "mr-3",
      )}
    >
      <LocaleToggle />
      <ThemeToggle />
    </div>
  )
}

function AppTitlebar() {
  return (
    <div
      data-testid="app-titlebar"
      className="fixed inset-x-0 top-0 z-50 flex h-(--app-titlebar-height) items-center justify-end [-webkit-app-region:drag]"
    >
      <TitlebarControls />
    </div>
  )
}

export { AppTitlebar, TitlebarControls }
