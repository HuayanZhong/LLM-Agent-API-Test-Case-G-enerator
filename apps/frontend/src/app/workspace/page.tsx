"use client"

import { Suspense } from "react"

import { useSession } from "@/features/auth/hooks/use-session"
import { WorkspaceShell } from "@/features/workspace/shell/workspace-page"
import { WorkspaceStatusScreen } from "@/features/workspace/shell/placeholder-view"

/**
 * 静态工作台入口：会话门禁留在 app 层，外壳与占位页在 features/workspace。
 * 读取查询参数的组件必须位于 Suspense 下，否则静态导出构建失败；回退视图与首屏会话确认态一致。
 */
export default function WorkspacePage() {
  const { view, logoutState, retry, logout } = useSession()

  if (view.status !== "ready") {
    return (
      <WorkspaceStatusScreen
        status={view.status}
        onRetry={view.status === "failed" ? retry : undefined}
      />
    )
  }

  return (
    <Suspense fallback={<WorkspaceStatusScreen status="loading" />}>
      <WorkspaceShell email={view.user.email} logoutState={logoutState} onLogout={logout} />
    </Suspense>
  )
}
