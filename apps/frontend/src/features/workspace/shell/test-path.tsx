"use client"

import { useState } from "react"
import {
  ArrowUpRight,
  Braces,
  ChevronDown,
  ClipboardCheck,
  FileCheck2,
  GitCompareArrows,
  ListRestart,
  Play,
  Workflow,
} from "lucide-react"
import { useTranslations } from "next-intl"

import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"

import { getWorkspacePage, type WorkspacePageId } from "../lib/navigation"

// 这里只展示步骤之间的关系。当前选中项代表阅读位置，不代表任务执行进度。
const stages = [
  { id: "prepare", icon: Braces, pages: ["interfaces", "settings"] },
  { id: "generate", icon: Workflow, pages: ["flows", "agents"] },
  { id: "confirm", icon: ClipboardCheck, pages: ["inbox", "tasks"] },
  { id: "execute", icon: Play, pages: ["tasks", "toolkit"] },
  { id: "compare", icon: GitCompareArrows, pages: ["rules", "scenes"] },
  { id: "review", icon: FileCheck2, pages: ["reports", "knowledge"] },
] as const

interface TestPathProps {
  onSelectPage: (page: WorkspacePageId) => void
}

function TestPath({ onSelectPage }: TestPathProps) {
  const t = useTranslations("workspace")
  const [current, setCurrent] = useState<(typeof stages)[number]>(stages[0])

  return (
    <section className="@container mt-7" aria-labelledby="test-path-title">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 id="test-path-title" className="font-label text-sm font-semibold tracking-wider">
          {t("placeholder.path")}
        </h2>
        <p className="text-xs text-muted-foreground">{t("guide.hint")}</p>
      </div>
      <div className="overflow-hidden rounded-xl border border-border bg-card text-card-foreground shadow-xs">
        <ol className="grid grid-cols-1 gap-y-4 border-b border-border bg-muted/35 bg-[radial-gradient(var(--border)_0.055rem,transparent_0.055rem)] bg-size-[0.875rem_0.875rem] px-2 py-5 @xs:grid-cols-3 @lg:grid-cols-6 lg:px-5 lg:py-6">
          {stages.map((stage, index) => {
            const Icon = stage.icon
            const active = stage.id === current.id
            return (
              <li key={stage.id} className="relative min-w-0">
                {index < stages.length - 1 && (
                  <span
                    aria-hidden="true"
                    className="absolute top-5 left-1/2 hidden h-px w-full bg-ring/60 @lg:block"
                  />
                )}
                <button
                  type="button"
                  aria-pressed={active}
                  aria-controls="stage-detail"
                  onClick={() => setCurrent(stage)}
                  className="group relative flex w-full flex-col items-center gap-2 rounded-md text-center text-xs outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span
                    className={cn(
                      "grid size-10 place-items-center rounded-xl border shadow-xs motion-safe:transition-all motion-safe:duration-200",
                      active
                        ? "border-primary bg-primary text-primary-foreground ring-4 ring-foreground/10"
                        : "border-border bg-background text-muted-foreground group-hover:border-ring group-hover:text-foreground motion-safe:group-hover:-translate-y-0.5",
                    )}
                  >
                    <Icon aria-hidden="true" className="size-5" strokeWidth={1.7} />
                  </span>
                  <span
                    className={cn(
                      "max-w-full text-balance leading-5",
                      active ? "font-semibold" : "text-foreground/80",
                    )}
                  >
                    {t(`guide.${stage.id}.label`)}
                  </span>
                </button>
              </li>
            )
          })}
        </ol>
        <div className="p-3 @xs:p-5 @lg:px-6" id="stage-detail">
          <div aria-live="polite" aria-atomic="true">
            <div
              key={current.id}
              className="motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-200"
            >
              <h3 className="text-base font-semibold">{t(`guide.${current.id}.title`)}</h3>
              <p className="mt-2 text-sm leading-6 text-foreground/75">
                {t(`guide.${current.id}.body`)}
              </p>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {current.pages.map((page) => {
              const label = t(getWorkspacePage(page).labelKey)
              return (
                <Button
                  key={page}
                  variant="outline"
                  size="sm"
                  type="button"
                  className="group"
                  aria-label={t("guide.open", { page: label })}
                  onClick={() => onSelectPage(page)}
                >
                  {label}
                  <ArrowUpRight
                    aria-hidden="true"
                    className="text-muted-foreground motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5 motion-safe:group-hover:-translate-y-0.5"
                  />
                </Button>
              )
            })}
          </div>
        </div>
      </div>
      <details className="group/replay mt-3 rounded-lg border border-border open:bg-muted/25">
        <summary className="flex cursor-pointer list-none items-center gap-3 rounded-lg px-4 py-3 text-sm outline-hidden hover:bg-accent/60 focus-visible:ring-2 focus-visible:ring-ring">
          <ListRestart className="size-4 shrink-0" aria-hidden="true" />
          <span className="font-medium">{t("guide.replay.title")}</span>
          <span className="ml-auto hidden text-xs text-muted-foreground lg:block">
            {t("guide.replay.hint")}
          </span>
          <ChevronDown
            aria-hidden="true"
            className="ml-auto size-4 shrink-0 text-muted-foreground group-open/replay:rotate-180 motion-safe:transition-transform lg:ml-0"
          />
        </summary>
        <div className="divide-y divide-border border-t border-border px-4 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-200">
          {(["evidence", "scope", "run"] as const).map((item) => (
            <div
              key={item}
              className="grid gap-x-4 gap-y-1 py-3 text-sm leading-6 lg:grid-cols-[9rem_1fr]"
            >
              <h3 className="font-medium">{t(`guide.replay.${item}.title`)}</h3>
              <p className="text-foreground/75">{t(`guide.replay.${item}.body`)}</p>
            </div>
          ))}
        </div>
      </details>
    </section>
  )
}

export { TestPath }
