"use client"

import { TitlebarControls } from "@/components/app-titlebar"

import { SpaceSwitcher, type SpaceSwitcherProps } from "./space-switcher"

interface WorkspaceTopbarProps {
  /** 当前空间；Suspense 回退渲染时尚无查询参数，左段只保留底色。 */
  switcher?: SpaceSwitcherProps
}

/**
 * 工作台顶栏：在正常文档流里占据窗口标题栏区域，整条可拖拽，右侧为系统窗口按钮留位。
 * 左段与侧栏同宽同底色放空间切换；右段放语言与主题入口。不显示产品名或自绘窗口按钮。
 */
function WorkspaceTopbar({ switcher }: WorkspaceTopbarProps) {
  return (
    <header
      data-testid="workspace-topbar"
      className="flex h-(--app-titlebar-height) shrink-0 items-stretch [-webkit-app-region:drag]"
    >
      {/* 左段宽度与侧栏一致（w-58），底色沿用 sidebar，让顶栏与侧栏连成同一块。 */}
      <div className="flex w-58 shrink-0 items-center border-r border-b border-sidebar-border bg-sidebar px-2 max-md:w-40">
        {switcher ? <SpaceSwitcher {...switcher} /> : null}
      </div>
      <div className="flex min-w-0 flex-1 items-center justify-end border-b border-border bg-background">
        <TitlebarControls />
      </div>
    </header>
  )
}

export { WorkspaceTopbar }
