"use client"

import { useRef, useState } from "react"
import { Check, ChevronsUpDown, Layers, Plus, Search } from "lucide-react"
import { useTranslations } from "next-intl"

import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import { Popover, PopoverContent, PopoverTrigger } from "@workspace/ui/components/popover"
import { cn } from "@workspace/ui/lib/utils"

import type { SpaceId, WorkspaceSpace } from "../lib/sample-spaces"
import { CreateSpaceForm } from "./create-space-form"

export interface SpaceSwitcherProps {
  space: WorkspaceSpace
  spaces: readonly WorkspaceSpace[]
  onSelect: (space: SpaceId) => void
  onCreate: (name: string, description: string) => void
}

function SpaceSwitcher({ space, spaces, onSelect, onCreate }: SpaceSwitcherProps) {
  const t = useTranslations("workspace")
  const [open, setOpen] = useState(false)
  const [creating, setCreating] = useState(false)
  const [query, setQuery] = useState("")
  const quickCreate = useRef<HTMLButtonElement>(null)
  const keyword = query.trim().toLowerCase()
  const matches = spaces.filter((item) => item.name.toLowerCase().includes(keyword))

  function handleOpenChange(next: boolean) {
    // 保持收起动画期间的高度，下次展开时再清空。
    if (next) {
      setQuery("")
      setCreating(false)
    }
    setOpen(next)
  }

  function select(next: SpaceId) {
    setOpen(false)
    if (next !== space.id) onSelect(next)
  }

  const listLabel = spaces.some((item) => "description" in item)
    ? t("spaceSwitcher.all")
    : t("spaceSwitcher.listLabel")

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label={t("spaceSwitcher.label", { space: space.name })}
          title={space.name}
          className="h-(--app-titlebar-control-size) min-w-0 flex-1 justify-start gap-1.5 px-1 text-sm font-semibold text-sidebar-foreground [-webkit-app-region:no-drag] hover:bg-sidebar-accent aria-expanded:bg-sidebar-accent motion-reduce:transition-none"
        >
          <span className="grid size-6 shrink-0 place-items-center rounded-md bg-primary text-primary-foreground max-md:hidden">
            <Layers className="size-3.5" aria-hidden="true" />
          </span>
          <span className="truncate">{space.name}</span>
          <ChevronsUpDown className="ml-auto size-3.5 text-muted-foreground" aria-hidden="true" />
        </Button>
      </PopoverTrigger>
      <Button
        ref={quickCreate}
        type="button"
        variant="ghost"
        size="icon-sm"
        title={t("create.title")}
        aria-label={t("create.title")}
        aria-haspopup="dialog"
        aria-expanded={open && creating}
        className="group size-(--app-titlebar-control-size) text-muted-foreground [-webkit-app-region:no-drag] hover:bg-sidebar-accent hover:text-sidebar-foreground"
        onClick={() => {
          if (open && creating) {
            setOpen(false)
            return
          }
          setQuery("")
          setCreating(true)
          setOpen(true)
        }}
      >
        <Plus
          className="size-4 motion-safe:transition-transform motion-safe:group-hover:rotate-90"
          aria-hidden="true"
        />
      </Button>
      <PopoverContent
        aria-label={creating ? t("create.title") : listLabel}
        align="start"
        side="bottom"
        sideOffset={6}
        collisionPadding={8}
        onInteractOutside={(event) => {
          // 加号与切换按钮共享一个弹层，点击加号应直接切换视图而非先触发关闭。
          if (quickCreate.current?.contains(event.target as Node)) event.preventDefault()
        }}
        className="max-h-(--radix-popover-content-available-height) w-80 max-w-(--radix-popover-content-available-width) gap-0 p-0 motion-reduce:animate-none!"
      >
        {creating ? (
          <CreateSpaceForm
            spaces={spaces}
            initialName={query.trim()}
            onCancel={() => setOpen(false)}
            onCreate={(name, description) => {
              setOpen(false)
              onCreate(name, description)
            }}
          />
        ) : (
          <>
            <div className="flex shrink-0 items-center gap-2 rounded-t-lg border-b border-border px-3 focus-within:ring-2 focus-within:ring-ring focus-within:ring-inset">
              <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <Input
                aria-label={t("spaceSwitcher.search")}
                placeholder={t("spaceSwitcher.searchPlaceholder")}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  // 输入法确认候选字不能同时切走项目。
                  if (
                    !event.nativeEvent.isComposing &&
                    event.key === "Enter" &&
                    matches.length === 1
                  )
                    select(matches[0]!.id)
                }}
                className="h-10 border-0 bg-transparent px-0 shadow-none focus-visible:ring-0 dark:bg-transparent"
              />
            </div>
            <p className="px-3 pt-3 pb-1.5 font-label text-xs tracking-widest text-muted-foreground">
              {listLabel}
            </p>
            <ul
              aria-label={listLabel}
              className="min-h-0 max-h-64 overflow-y-auto overscroll-contain px-1.5 pb-1.5"
            >
              {matches.map((item) => {
                const selected = item.id === space.id
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      aria-current={selected ? "true" : undefined}
                      aria-label={item.name}
                      title={item.name}
                      onClick={() => select(item.id)}
                      className={cn(
                        "flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-sm outline-hidden hover:bg-accent focus-visible:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset motion-safe:transition-colors",
                        selected && "bg-sidebar-accent font-medium text-sidebar-accent-foreground",
                      )}
                    >
                      <span className="min-w-0 flex-1 truncate">{item.name}</span>
                      <span className="text-xs text-muted-foreground">
                        {"description" in item
                          ? t("spaceSwitcher.temporary")
                          : t("spaceSwitcher.sample")}
                      </span>
                      {selected && <Check className="size-4 shrink-0" aria-hidden="true" />}
                    </button>
                  </li>
                )
              })}
              {matches.length === 0 && (
                <li className="px-2 py-3 text-sm text-muted-foreground">
                  <output>{t("spaceSwitcher.empty")}</output>
                </li>
              )}
            </ul>
            <div className="shrink-0 border-t border-border p-1.5">
              <Button
                type="button"
                variant="ghost"
                className="w-full justify-start"
                onClick={() => setCreating(true)}
              >
                <Plus aria-hidden="true" />
                {t("create.title")}
              </Button>
              <p className="px-2.5 py-1 text-xs leading-5 text-muted-foreground">
                {t("spaceSwitcher.sampleNote")}
              </p>
            </div>
          </>
        )}
      </PopoverContent>
    </Popover>
  )
}

export { SpaceSwitcher }
