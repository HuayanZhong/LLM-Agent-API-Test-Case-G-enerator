"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Loader2 } from "lucide-react"
import { useTranslations } from "next-intl"
import { toast } from "sonner"

import { Button } from "@workspace/ui/components/button"
import { Checkbox } from "@workspace/ui/components/checkbox"
import { Label } from "@workspace/ui/components/label"

import { authStatus, login } from "@/features/auth/auth-api"
import { saveSessionId } from "@/features/auth/session-storage"

import { useAuthErrorMessage } from "../../_hooks/use-auth-error-message"
import { useRememberedEmail } from "../../_hooks/use-remembered-email"
import { validateLogin, type AuthErrors } from "../../_lib/validate-auth"
import { EmailField } from "../fields/email-field"
import { PasswordField } from "../fields/password-field"

const loginErrors = {
  401: "invalidCredentials",
  403: "unverifiedEmail",
  429: "rateLimited",
} as const

function LoginForm() {
  const t = useTranslations("auth.login")
  const router = useRouter()
  const errorMessage = useAuthErrorMessage()
  // 密码只存在组件内存；邮箱与“记住邮箱”由 useRememberedEmail 管理。
  const [password, setPassword] = React.useState("")
  const [errors, setErrors] = React.useState<AuthErrors>({})
  const [submitted, setSubmitted] = React.useState(false)
  const [submitting, setSubmitting] = React.useState(false)

  // refs 用于校验失败后把焦点移到第一个错误字段。
  const emailRef = React.useRef<HTMLInputElement>(null)
  const passwordRef = React.useRef<HTMLInputElement>(null)
  const pending = React.useRef<AbortController | null>(null)

  const {
    email,
    remember,
    setEmail,
    setRemember,
    save: saveRememberedEmail,
    clear: clearRememberedEmail,
  } = useRememberedEmail()

  // 离开登录页后取消请求，迟到的响应不得写入会话或触发导航。
  React.useEffect(() => () => pending.current?.abort(), [])

  function revalidate(nextEmail: string, nextPassword: string) {
    // 首次提交前不显示错误，避免用户还没操作就被红字打断；提交后再随输入实时修正。
    if (!submitted) {
      return
    }

    setErrors(validateLogin({ email: nextEmail, password: nextPassword }))
  }

  function handleEmailChange(value: string) {
    setEmail(value)
    revalidate(value, password)
  }

  function handlePasswordChange(value: string) {
    setPassword(value)
    revalidate(email, value)
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    // 表单使用 noValidate，原生校验提示会与自定义错误重复，统一由 validateLogin 负责。
    event.preventDefault()

    // 同步锁覆盖 React 提交下一次渲染之前的重复事件。
    if (pending.current) return

    const nextErrors = validateLogin({ email, password })
    setErrors(nextErrors)
    setSubmitted(true)

    if (nextErrors.email || nextErrors.password) {
      // 把焦点送到第一个错误字段，键盘用户不用再手动找。
      if (nextErrors.email) {
        emailRef.current?.focus()
      } else {
        passwordRef.current?.focus()
      }

      // 表单级错误用 Toast 汇总；字段级错误仍留在输入框下方。
      toast.error(t("errorSummary"), {
        description: t("errorDescription"),
      })
      return
    }

    const request = new AbortController()
    pending.current = request
    setSubmitting(true)
    let navigating = false
    try {
      const session = await login(email.trim(), password, request.signal)
      if (request.signal.aborted) return
      // 先持久化 ID，工作台挂载时会用它重新向 BFF 确认身份。
      saveSessionId(session.sessionId)
      if (remember) {
        saveRememberedEmail(email.trim())
      } else {
        clearRememberedEmail()
      }
      router.replace("/workspace/")
      navigating = true
      toast.success(t("signedIn"))
    } catch (error) {
      if (request.signal.aborted) return
      const status = authStatus(error)
      // 只按公开状态码选择双语文案，避免将上游原始错误显示给用户。
      const message =
        status === 401 || status === 403 || status === 429 ? loginErrors[status] : "unavailable"
      toast.error(t(message))
    } finally {
      // 保持按钮锁定直到成功导航卸载，失败时才允许继续提交。
      if (!navigating && !request.signal.aborted) {
        pending.current = null
        setSubmitting(false)
      }
    }
  }

  return (
    <div className="w-full">
      {/* 主题与语言入口由全局窗口标题栏提供，表单这里不再重复。 */}
      <div className="mb-8">
        <h1 className="font-title text-2xl leading-tight tracking-tight sm:text-3xl motion-safe:animate-in motion-safe:slide-in-from-bottom-1 motion-safe:duration-200 motion-safe:ease-out">
          {t("title")}
        </h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">{t("subtitle")}</p>
      </div>

      {/* noValidate 关闭浏览器原生校验，保持错误文案和焦点顺序由前端统一控制。 */}
      <form
        aria-label={t("formLabel")}
        noValidate
        onSubmit={handleSubmit}
        className="space-y-4 sm:space-y-5"
      >
        <EmailField
          id="login-email"
          value={email}
          onChange={handleEmailChange}
          error={errorMessage(errors.email)}
          inputRef={emailRef}
        />

        <PasswordField
          id="login-password"
          value={password}
          onChange={handlePasswordChange}
          error={errorMessage(errors.password)}
          inputRef={passwordRef}
        />

        {/* 记住邮箱与注册入口同一行：左侧选项，右侧次要导航；窄屏允许换行。 */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Checkbox
              id="remember-email"
              aria-label={t("remember")}
              checked={remember}
              onCheckedChange={(checked) => {
                const nextRemember = checked === true
                setRemember(nextRemember)
                if (!nextRemember) {
                  // 取消勾选立即清除本地邮箱；先把当前值固定在输入框里，避免输入被一起清空。
                  setEmail(email)
                  clearRememberedEmail()
                }
              }}
            />
            <Label htmlFor="remember-email" className="font-normal text-muted-foreground">
              {t("remember")}
            </Label>
          </div>
          <p className="text-sm text-muted-foreground">
            {t("noAccount")}{" "}
            <Link
              href="/register/"
              className="font-medium text-foreground underline underline-offset-4 hover:text-foreground/80"
            >
              {t("goRegister")}
            </Link>
          </p>
        </div>

        <Button type="submit" className="w-full" disabled={submitting}>
          {submitting ? (
            <>
              <Loader2 className="size-4 motion-safe:animate-spin" />
              {t("submitting")}
            </>
          ) : (
            t("submit")
          )}
        </Button>
      </form>
    </div>
  )
}

export { LoginForm }
