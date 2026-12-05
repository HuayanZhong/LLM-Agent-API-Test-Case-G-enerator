"use client"

import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import type { AuthUser } from "@workspace/types"

import { authStatus, getSession, logout } from "../api/auth-api"
import { clearSessionId, readSessionId } from "../api/session-storage"

type SessionView =
  | { status: "loading" | "failed" }
  | { status: "ready"; user: AuthUser; sessionId: string }

type LogoutState = "idle" | "pending" | "failed"

interface UseSessionResult {
  view: SessionView
  logoutState: LogoutState
  retry: () => void
  logout: () => Promise<void>
}

/** 受保护页面的会话门禁：恢复会话、失败重试与退出编排。 */
export function useSession(): UseSessionResult {
  const router = useRouter()
  const [view, setView] = useState<SessionView>({ status: "loading" })
  const [attempt, setAttempt] = useState(0)
  const [logoutState, setLogoutState] = useState<LogoutState>("idle")
  const logoutPending = useRef(false)

  useEffect(() => {
    const request = new AbortController()
    async function restore() {
      try {
        const sessionId = readSessionId()
        // 缺少本地凭证时无需请求 BFF，可直接回到登录页。
        if (!sessionId) {
          router.replace("/login/")
          return
        }
        const { user } = await getSession(sessionId, request.signal)
        if (!request.signal.aborted) setView({ status: "ready", user, sessionId })
      } catch (error) {
        if (request.signal.aborted) return
        // 只有 401 确认访客已失去会话，临时故障保留凭证以便重试。
        if (authStatus(error) === 401) {
          clearSessionId()
          router.replace("/login/")
          return
        }
        setView({ status: "failed" })
      }
    }
    void restore()
    // 路由离开或重新确认时，旧请求不能再更新界面或触发跳转。
    return () => request.abort()
  }, [attempt, router])

  async function handleLogout() {
    // 同步锁避免上一条退出请求尚未得到确认时再次提交。
    if (view.status !== "ready" || logoutPending.current) return
    logoutPending.current = true
    setLogoutState("pending")
    try {
      // 等待 BFF 撤销会话。连接失败时保留凭证，方便重新提交退出。
      await logout(view.sessionId)
      clearSessionId()
      setView({ status: "loading" })
      router.replace("/login/")
    } catch {
      logoutPending.current = false
      setLogoutState("failed")
    }
  }

  function retry() {
    setView({ status: "loading" })
    setAttempt(attempt + 1)
  }

  return { view, logoutState, retry, logout: handleLogout }
}
