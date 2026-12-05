"use client"

import { useTranslations } from "next-intl"
import { Button } from "@workspace/ui/components/button"

import { useSession } from "@/features/auth/hooks/use-session"

/** 静态工作台入口。BFF 确认会话后才展示用户信息和退出操作。 */
export default function WorkspacePage() {
  const t = useTranslations("workspace")
  const { view, logoutState, retry, logout } = useSession()

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-6 pb-12 pt-20">
      <h1 className="font-title text-3xl font-semibold motion-safe:animate-in motion-safe:slide-in-from-bottom-1 motion-safe:duration-200 motion-safe:ease-out">
        {t("title")}
      </h1>
      {view.status === "loading" && <output>{t("loading")}</output>}
      {view.status === "failed" && (
        <div className="space-y-3">
          <p role="alert">{t("sessionUnavailable")}</p>
          <Button onClick={retry}>{t("retry")}</Button>
        </div>
      )}
      {view.status === "ready" && (
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-lg border p-4 motion-safe:animate-in motion-safe:slide-in-from-bottom-1 motion-safe:duration-200 motion-safe:ease-out">
          <p className="break-all">{view.user.email}</p>
          <Button variant="outline" onClick={logout} disabled={logoutState === "pending"}>
            {t(logoutState === "pending" ? "signingOut" : "signOut")}
          </Button>
          {logoutState === "failed" && <p role="alert">{t("logoutFailed")}</p>}
        </section>
      )}
    </main>
  )
}
