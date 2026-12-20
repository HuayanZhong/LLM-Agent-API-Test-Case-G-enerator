"use client"

import { useLayoutEffect, useRef } from "react"
import { LogOut } from "lucide-react"
import { useTranslations } from "next-intl"

import { cn } from "@workspace/ui/lib/utils"

import {
  WORKSPACE_NAVIGATION,
  type WorkspacePageEntry,
  type WorkspacePageId,
} from "../lib/navigation"

interface WorkspaceSidebarProps {
  page: WorkspacePageId
  email: string
  logoutState: "idle" | "pending" | "failed"
  onSelectPage: (page: WorkspacePageId) => void
  onLogout: () => void
}

/**
 * 左侧展开式导航：分组由 WORKSPACE_PAGES 折叠而来，底部固定设置与账号区。
 * 导航区独立滚动，最小窗口 800×600 下账号区仍保持可见。
 */
function WorkspaceSidebar({
  page,
  email,
  logoutState,
  onSelectPage,
  onLogout,
}: WorkspaceSidebarProps) {
  const t = useTranslations("workspace")
  const nav = useRef<HTMLElement>(null)

  useLayoutEffect(() => {
    // 深链和历史回退没有点击焦点，小窗口里当前项可能被固定账号区挡住。
    const list = nav.current
    const current = list?.querySelector('[aria-current="page"]')
    if (!list || !current) return
    const reveal = () => current.scrollIntoView?.({ block: "nearest" })
    reveal()
    // 缩小桌面窗口或出现退出错误时，账号区上方的可用高度也会变化。
    const observer = new ResizeObserver(reveal)
    observer.observe(list)
    return () => observer.disconnect()
  }, [page])

  return (
    <aside className="flex w-58 shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground max-md:w-40">
      <nav
        ref={nav}
        aria-label={t("navLabel")}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 py-3 [@media(max-height:42rem)]:py-1.5"
      >
        {WORKSPACE_NAVIGATION.lead.map((item) => (
          <NavItem key={item.id} page={item} active={page === item.id} onSelect={onSelectPage} />
        ))}
        {WORKSPACE_NAVIGATION.groups.map((group) => (
          <div key={group.id}>
            <div
              className="mx-2 mt-3 h-px bg-sidebar-border [@media(max-height:42rem)]:mt-1.5"
              aria-hidden="true"
            />
            <p className="px-2.5 pt-3 pb-1.5 font-label text-xs font-medium tracking-widest text-muted-foreground [@media(max-height:42rem)]:pt-1.5 [@media(max-height:42rem)]:pb-1">
              {t(group.headingKey)}
            </p>
            <ul className="space-y-0.5">
              {group.pages.map((item) => (
                <li key={item.id}>
                  <NavItem page={item} active={page === item.id} onSelect={onSelectPage} />
                </li>
              ))}
            </ul>
          </div>
        ))}
        <div
          className="mx-2 mt-3 h-px bg-sidebar-border [@media(max-height:42rem)]:mt-1.5"
          aria-hidden="true"
        />
        <ul className="mt-1.5 space-y-0.5">
          {WORKSPACE_NAVIGATION.utility.map((item) => (
            <li key={item.id}>
              <NavItem page={item} active={page === item.id} onSelect={onSelectPage} />
            </li>
          ))}
        </ul>
      </nav>
      <div className="shrink-0 border-t border-sidebar-border p-2 [@media(max-height:42rem)]:py-1">
        {WORKSPACE_NAVIGATION.footer.map((item) => (
          <NavItem key={item.id} page={item} active={page === item.id} onSelect={onSelectPage} />
        ))}
        <div className="mt-2 border-t border-sidebar-border pt-2 [@media(max-height:42rem)]:mt-1 [@media(max-height:42rem)]:pt-1">
          <p className="truncate px-2.5 font-mono text-xs text-muted-foreground" title={email}>
            {email}
          </p>
          <button
            type="button"
            onClick={onLogout}
            disabled={logoutState === "pending"}
            className="mt-1 flex min-h-8 w-full items-center gap-2.5 rounded-md px-2.5 text-left text-sm text-sidebar-foreground/80 outline-hidden hover:bg-sidebar-accent hover:text-sidebar-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring disabled:opacity-50 motion-safe:transition-colors"
          >
            <LogOut aria-hidden="true" className="size-4 shrink-0" />
            {t(logoutState === "pending" ? "signingOut" : "signOut")}
          </button>
          {logoutState === "failed" ? (
            <p role="alert" className="mt-1 px-2.5 text-xs text-destructive">
              {t("logoutFailed")}
            </p>
          ) : null}
        </div>
      </div>
    </aside>
  )
}

interface NavItemProps {
  page: WorkspacePageEntry
  active: boolean
  onSelect: (page: WorkspacePageId) => void
}

function NavItem({ page, active, onSelect }: NavItemProps) {
  const t = useTranslations("workspace")
  const Icon = page.icon

  return (
    <button
      type="button"
      aria-current={active ? "page" : undefined}
      onClick={() => onSelect(page.id)}
      className={cn(
        "relative flex min-h-8 w-full scroll-my-2 items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left text-sm outline-hidden focus-visible:ring-2 focus-visible:ring-sidebar-ring motion-safe:transition-colors motion-safe:duration-150 [@media(max-height:42rem)]:min-h-7 [@media(max-height:42rem)]:py-1",
        "before:absolute before:left-0 before:h-4 before:w-0.5 before:rounded-full before:bg-sidebar-accent-foreground motion-safe:before:transition-transform motion-safe:before:duration-150",
        active
          ? "bg-sidebar-accent font-semibold text-sidebar-accent-foreground ring-1 ring-sidebar-border ring-inset"
          : "text-sidebar-foreground/80 before:scale-y-0 hover:bg-sidebar-accent hover:text-sidebar-foreground",
      )}
    >
      <Icon className="size-4 shrink-0" aria-hidden="true" />
      <span>{t(page.labelKey)}</span>
    </button>
  )
}

export { WorkspaceSidebar }
