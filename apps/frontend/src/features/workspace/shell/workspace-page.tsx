"use client"

import { useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { useTranslations } from "next-intl"

import { buildWorkspaceHref, resolveWorkspaceQuery, type WorkspacePageId } from "../lib/navigation"
import {
  SAMPLE_SPACES,
  type PreviewSpace,
  type SpaceId,
  type WorkspaceSpace,
} from "../lib/sample-spaces"
import { PlaceholderView } from "./placeholder-view"
import { WorkspaceSidebar } from "./workspace-sidebar"
import { WorkspaceTopbar } from "./workspace-topbar"

interface WorkspaceShellProps {
  email: string
  logoutState: "idle" | "pending" | "failed"
  onLogout: () => void
}

/**
 * 会话确认后的三区外壳：顶栏、左侧导航、独立滚动的内容区。
 * 当前空间与页面只从查询参数读取；非法值在渲染时回落，不改写地址栏。
 */
function WorkspaceShell({ email, logoutState, onLogout }: WorkspaceShellProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const t = useTranslations("workspace")
  // 临时项目只在当前工作台内可用。卸载后清空，也不把表单内容带入 URL。
  const [previews, setPreviews] = useState<PreviewSpace[]>([])
  const { space, page, expired } = resolveWorkspaceQuery(searchParams, previews)
  const spaces: WorkspaceSpace[] = [
    ...previews,
    ...SAMPLE_SPACES.map(({ id, nameKey }) => ({ id, name: t(nameKey) })),
  ]
  const current = spaces.find((item) => item.id === space)!

  function navigate(nextSpace: SpaceId, nextPage: WorkspacePageId) {
    router.push(buildWorkspaceHref(nextSpace, nextPage))
  }

  function handleSelectPage(nextPage: WorkspacePageId) {
    if (nextPage !== page || expired) navigate(space, nextPage)
  }

  // 切换空间后回到概览，不保留上一个空间的页面位置。
  function handleSelectSpace(nextSpace: SpaceId) {
    navigate(nextSpace, "overview")
  }

  function createSpace(name: string, description: string) {
    const item: PreviewSpace = { id: `preview-${crypto.randomUUID()}`, name, description }
    setPreviews((items) => [item, ...items])
    handleSelectSpace(item.id)
  }

  return (
    <div className="flex h-svh flex-col bg-background text-foreground">
      <WorkspaceTopbar
        switcher={{ space: current, spaces, onSelect: handleSelectSpace, onCreate: createSpace }}
      />
      <div className="flex min-h-0 flex-1">
        <WorkspaceSidebar
          page={page}
          email={email}
          logoutState={logoutState}
          onSelectPage={handleSelectPage}
          onLogout={onLogout}
        />
        {/* 不按空间/页面加 key：切换时原地换文案，避免整块内容重播进入动效而被看成“整体振动”。 */}
        <PlaceholderView
          space={current}
          page={page}
          expired={expired}
          onSelectPage={handleSelectPage}
        />
      </div>
    </div>
  )
}

export { WorkspaceShell }
