"use client"

import { useRouter } from "next/navigation"
import { useEffect } from "react"

export default function Page() {
  const router = useRouter()

  // 工作台尚未实现：根路径先进入登录页；工作台就位后这里改为工作台并加未认证守卫。
  useEffect(() => {
    router.replace("/login/")
  }, [router])

  // 跳转瞬间只保留窗口拖拽区；不挂完整标题栏，避免提前加载玻璃与像素内核。
  return (
    <div
      aria-hidden="true"
      data-testid="route-titlebar-placeholder"
      className="fixed inset-x-0 top-0 z-50 h-(--app-titlebar-height) [-webkit-app-region:drag]"
    />
  )
}
