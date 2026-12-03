"use client"

import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import type { AuthUser } from "@workspace/types"
import { Button } from "@workspace/ui/components/button"

import { authStatus, getSession, logout } from "@/features/auth/auth-api"
import { clearSessionId, readSessionId } from "@/features/auth/session-storage"

type SessionView =
  | { status: "loading" | "failed" }
  | { status: "ready"; user: AuthUser; sessionId: string }

/** 静态工作台入口。BFF 确认会话后才展示用户信息和退出操作。 */
export default function WorkspacePage() {
  const router = useRouter()
  const t = useTranslations("workspace")
  const [view, setView] = useState<SessionView>({ status: "loading" })
  const [attempt, setAttempt] = useState(0)
  const [logoutState, setLogoutState] = useState<"idle" | "pending" | "failed">("idle")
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

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-6 pb-12 pt-20">
      <h1 className="font-title text-3xl font-semibold motion-safe:animate-in motion-safe:slide-in-from-bottom-1 motion-safe:duration-200 motion-safe:ease-out">
        {t("title")}
      </h1>
      {view.status === "loading" && <output>{t("loading")}</output>}
      {view.status === "failed" && (
        <div className="space-y-3">
          <p role="alert">{t("sessionUnavailable")}</p>
          <Button
            onClick={() => {
              setView({ status: "loading" })
              setAttempt(attempt + 1)
            }}
          >
            {t("retry")}
          </Button>
        </div>
      )}
      {view.status === "ready" && (
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-lg border p-4 motion-safe:animate-in motion-safe:slide-in-from-bottom-1 motion-safe:duration-200 motion-safe:ease-out">
          <p className="break-all">{view.user.email}</p>
          <Button variant="outline" onClick={handleLogout} disabled={logoutState === "pending"}>
            {t(logoutState === "pending" ? "signingOut" : "signOut")}
          </Button>
          {logoutState === "failed" && <p role="alert">{t("logoutFailed")}</p>}
        </section>
      )}
    </main>
  )
}
