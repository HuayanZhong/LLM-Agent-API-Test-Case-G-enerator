"use client"

import Link from "next/link"
import { useTranslations } from "next-intl"

import { AppTitlebar } from "@/components/app-titlebar"

/**
 * 未知地址的 404 页：静态导出下不经过 (auth) 布局，这里补挂全局标题栏，
 * 让桌面壳在未知路由仍有窗口拖拽区与语言、主题入口。
 */
export default function NotFound() {
  const t = useTranslations("notFound")

  return (
    <main className="grid min-h-svh place-items-center px-6 py-16">
      <AppTitlebar />
      <div className="max-w-md space-y-3 text-center">
        <p className="font-mono text-xs tracking-wider text-muted-foreground">404</p>
        <h1 className="font-title text-2xl leading-tight tracking-tight text-foreground sm:text-3xl">
          {t("title")}
        </h1>
        <p className="text-sm leading-6 text-foreground/75">{t("description")}</p>
        <p className="text-sm">
          <Link
            href="/login/"
            className="font-medium text-foreground underline underline-offset-4 hover:text-foreground/80 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-hidden"
          >
            {t("back")}
          </Link>
        </p>
      </div>
    </main>
  )
}
