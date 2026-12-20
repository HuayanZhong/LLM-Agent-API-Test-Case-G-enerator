"use client"

import { useLayoutEffect, useRef } from "react"
import { LoaderCircle } from "lucide-react"
import { useTranslations } from "next-intl"

import { Button } from "@workspace/ui/components/button"

import { getWorkspacePage, type WorkspacePageId } from "../lib/navigation"
import type { WorkspaceSpace } from "../lib/sample-spaces"
import { TestPath } from "./test-path"
import { WorkspaceTopbar } from "./workspace-topbar"

interface WorkspaceStatusScreenProps {
  status: "loading" | "failed"
  onRetry?: () => void
}

/**
 * 会话确认中或确认失败时的整屏：顶栏常驻（语言/主题入口可用），内容区只显示状态。
 * 导航栏与受保护内容此时不渲染；Suspense 回退也复用这一视图。
 */
function WorkspaceStatusScreen({ status, onRetry }: WorkspaceStatusScreenProps) {
  const t = useTranslations("workspace")

  return (
    <div className="flex h-svh flex-col bg-background text-foreground">
      <WorkspaceTopbar />
      <main className="flex min-h-0 flex-1 items-center-safe justify-center overflow-y-auto px-6 py-10">
        {status === "loading" ? (
          <output className="flex items-center gap-2 font-mono text-xs tracking-wider text-muted-foreground">
            <LoaderCircle aria-hidden="true" className="size-4 motion-safe:animate-spin" />
            {t("loading")}
          </output>
        ) : (
          <div className="space-y-3 text-center">
            <p role="alert" className="text-sm text-destructive">
              {t("sessionUnavailable")}
            </p>
            {onRetry ? <Button onClick={onRetry}>{t("retry")}</Button> : null}
          </div>
        )}
      </main>
    </div>
  )
}

interface PlaceholderViewProps {
  space: WorkspaceSpace
  page: WorkspacePageId
  expired?: boolean
  onSelectPage: (page: WorkspacePageId) => void
}

/** 未接入业务时只解释页面用途和依据，不把缺少数据展示成零条记录。 */
function PlaceholderView({ space, page, expired, onSelectPage }: PlaceholderViewProps) {
  const t = useTranslations("workspace")
  const pageDef = getWorkspacePage(page)
  const temporary = "description" in space
  const main = useRef<HTMLElement>(null)

  useLayoutEffect(() => {
    // 查询参数切换复用同一个滚动容器，旧位置可能使新空间的页头不可见。
    if (main.current) main.current.scrollTop = 0
  }, [space.id, page])

  return (
    <main
      ref={main}
      aria-labelledby="workspace-title"
      className="min-w-0 flex-1 overflow-y-auto overscroll-contain [scrollbar-gutter:stable]"
    >
      {/* 外层只做定高与裁剪：进入动效会把内容下推 4px，不裁剪时滚动容器会短暂多出 4px 而闪出滚动条。 */}
      <div className="mx-auto flex min-h-full w-full max-w-4xl flex-col overflow-clip px-4 py-6 md:px-8 md:py-8 lg:px-12 lg:py-9">
        {/* 进入动效只在外壳挂载时播一次；页面与空间切换原地换文案，不重播位移。 */}
        <div className="flex min-h-0 flex-1 flex-col motion-safe:animate-in motion-safe:slide-in-from-bottom-1 motion-safe:duration-200 motion-safe:ease-out">
          {expired && (
            <output className="mb-4 rounded-md bg-muted p-3 text-sm">{t("create.expired")}</output>
          )}
          <div className="flex flex-wrap items-center gap-3">
            <p className="max-w-full wrap-anywhere font-label text-xs font-semibold tracking-widest text-muted-foreground">
              {t(temporary ? "create.eyebrow" : "placeholder.eyebrow", { space: space.name })}
            </p>
            <span aria-hidden="true" className="h-px flex-1 bg-border" />
            <p className="font-mono text-xs tracking-wider text-muted-foreground">
              {t("placeholder.badge")}
            </p>
          </div>
          <h1
            id="workspace-title"
            aria-live="polite"
            className="mt-5 font-title text-2xl leading-tight tracking-tight text-foreground sm:text-3xl"
          >
            {t(pageDef.labelKey)}
          </h1>
          <p className="mt-2 max-w-2xl wrap-anywhere whitespace-pre-line text-sm leading-6 text-foreground/75">
            {temporary && page === "overview" && space.description
              ? space.description
              : t(`placeholder.purpose.${page}`)}
          </p>
          {page === "overview" ? <TestPath key={space.id} onSelectPage={onSelectPage} /> : null}
          <dl className="mt-6 grid gap-5 border-t border-border pt-5 lg:grid-cols-2 lg:gap-8">
            {(["first", "second"] as const).map((field) => (
              <div key={field}>
                <dt className="text-sm font-semibold">
                  {t(`placeholder.details.${page}.${field}.title`)}
                </dt>
                <dd className="mt-2 text-sm leading-6 text-foreground/75">
                  {t(`placeholder.details.${page}.${field}.body`)}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </main>
  )
}

export { PlaceholderView, WorkspaceStatusScreen }
