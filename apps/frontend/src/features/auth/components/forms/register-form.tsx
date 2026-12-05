"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Loader2 } from "lucide-react"
import { useTranslations } from "next-intl"
import { toast } from "sonner"

import { Button } from "@workspace/ui/components/button"
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@workspace/ui/components/alert"

import {
  authInvalidFields,
  authStatus,
  requestSignupCode,
  resendSignupCode,
  signupErrorCode,
  verifySignupCode,
} from "@/features/auth/api/auth-api"
import { saveSessionId } from "@/features/auth/api/session-storage"

import { CODE_RESEND_SECONDS, VERIFICATION_CODE_LENGTH } from "../../lib/auth-constants"
import { saveRememberedEmail } from "../../lib/remembered-email"
import {
  serverAuthErrors,
  validateLogin,
  validateSignupVerification,
} from "../../lib/validate-auth"
import { useAuthErrorMessage } from "../../hooks/use-auth-error-message"
import { useAuthFieldErrors } from "../../hooks/use-auth-field-errors"
import { CodeField } from "../fields/code-field"
import { EmailField } from "../fields/email-field"
import { PasswordField } from "../fields/password-field"

type SubmitStatus = "idle" | "sending" | "submitting"

function RegisterForm() {
  const router = useRouter()
  const t = useTranslations("auth.register")
  const tFields = useTranslations("fields")
  const errorMessage = useAuthErrorMessage()
  const [email, setEmail] = React.useState("")
  const [code, setCode] = React.useState("")
  const [password, setPassword] = React.useState("")
  const [codeSent, setCodeSent] = React.useState(false)
  const [duplicateEmail, setDuplicateEmail] = React.useState(false)
  const [resendAt, setResendAt] = React.useState(0)
  const [resendIn, setResendIn] = React.useState(0)
  const {
    errors,
    setErrors,
    present,
    refs: { email: emailRef, password: passwordRef, code: codeRef },
  } = useAuthFieldErrors({ title: t("errorSummary"), description: t("errorDescription") })
  const [validationMode, setValidationMode] = React.useState<"send" | "verify" | null>(null)
  const [status, setStatus] = React.useState<SubmitStatus>("idle")

  const pending = React.useRef<AbortController | null>(null)

  // 以实际截止时间为准，后台窗口暂停计时器后不会额外等待。
  React.useEffect(() => {
    if (!resendAt) return

    const interval = window.setInterval(() => {
      const remaining = Math.max(0, Math.ceil((resendAt - Date.now()) / 1000))
      setResendIn(remaining)
      if (remaining === 0) window.clearInterval(interval)
    }, 1000)

    return () => window.clearInterval(interval)
  }, [resendAt])

  // 离开注册页后，迟到的响应不能更新表单或触发跳转。
  React.useEffect(() => () => pending.current?.abort(), [])

  function revalidate(nextEmail: string, nextCode: string, nextPassword: string) {
    // 两个动作的必填字段不同，编辑时沿用用户最近一次选择的动作。
    if (validationMode === "send") {
      setErrors(validateLogin({ email: nextEmail, password: nextPassword }))
    } else if (validationMode === "verify") {
      setErrors(validateSignupVerification({ email: nextEmail, code: nextCode }))
    }
  }

  function handleEmailChange(value: string) {
    setEmail(value)
    // 验证码、冷却和重复邮箱提示都属于原邮箱，切换邮箱后一起清空。
    setCodeSent(false)
    setDuplicateEmail(false)
    setCode("")
    setResendAt(0)
    setResendIn(0)
    revalidate(value, "", password)
  }

  function handleCodeChange(value: string) {
    setCode(value)
    revalidate(email, value, password)
  }

  function handlePasswordChange(value: string) {
    setPassword(value)
    revalidate(email, code, value)
  }

  async function handleSendCode() {
    if (pending.current || resendIn > 0) return

    const credentials = validateLogin({ email, password })
    if (credentials.email || credentials.password) {
      setValidationMode("send")
      // 邮箱错误优先展示专用提示；密码错误沿用表单汇总文案。
      present(
        credentials,
        credentials.email
          ? { title: t("invalidEmailToast"), description: errorMessage(credentials.email) }
          : { title: t("errorSummary"), description: errorMessage(credentials.password) },
      )
      return
    }

    const request = new AbortController()
    pending.current = request
    setStatus("sending")
    try {
      const address = email.trim()
      if (codeSent) {
        await resendSignupCode(address, request.signal)
      } else {
        await requestSignupCode(address, password, request.signal)
      }
      if (request.signal.aborted) return
      // 重发时上一封邮件的验证码可能已被替换，清空输入以避免误提交。
      setCode("")
      setCodeSent(true)
      setResendAt(Date.now() + CODE_RESEND_SECONDS * 1000)
      setResendIn(CODE_RESEND_SECONDS)
      setErrors({})
      setValidationMode(null)
      toast.success(t("codeSent"), {
        description: t("codeSentDescription", { length: VERIFICATION_CODE_LENGTH }),
      })
    } catch (error) {
      if (request.signal.aborted) return
      const fieldErrors = serverAuthErrors(authInvalidFields(error))
      if (fieldErrors) {
        setValidationMode("send")
        present(fieldErrors)
        return
      }
      const state = authStatus(error)
      // 账号状态使用稳定公开码分流；不再把重复注册伪装成已发送。
      switch (signupErrorCode(error)) {
        case "email_already_registered":
          setDuplicateEmail(true)
          setCodeSent(false)
          toast.error(t("emailAlreadyRegistered"), {
            description: t("emailAlreadyRegisteredDescription"),
          })
          break
        case "weak_password":
          toast.error(t("weakPassword"))
          break
        case "email_address_invalid":
          toast.error(t("invalidAddress"))
          break
        case "email_address_not_authorized":
          toast.error(t("mailRestricted"))
          break
        case "signup_disabled":
          toast.error(t("signupDisabled"))
          break
        default:
          toast.error(
            t(state === 429 ? "rateLimited" : state === 400 ? "sendRejected" : "unavailable"),
          )
      }
    } finally {
      if (!request.signal.aborted) {
        pending.current = null
        setStatus("idle")
      }
    }
  }

  function handleGoToLogin() {
    // 登录页通过该键回填邮箱；只保存邮箱，密码与验证码不落本地存储。
    saveRememberedEmail(email)
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending.current) return

    // 邮件可能在刷新前已寄出，验证只依赖邮件中的验证码和对应邮箱。
    const nextErrors = validateSignupVerification({ email, code })
    setValidationMode("verify")

    if (nextErrors.email || nextErrors.code) {
      present(nextErrors)
      return
    }
    setErrors(nextErrors)

    const request = new AbortController()
    pending.current = request
    setStatus("submitting")
    let verified = false
    try {
      const session = await verifySignupCode(email.trim(), code, request.signal)
      if (request.signal.aborted) return
      // 工作台挂载后会用这次验证码验证建立的会话向 BFF 确认身份。
      saveSessionId(session.sessionId)
      router.replace("/workspace/")
      verified = true
      toast.success(t("success"))
    } catch (error) {
      if (request.signal.aborted) return
      const fieldErrors = serverAuthErrors(authInvalidFields(error))
      if (fieldErrors) {
        present(fieldErrors)
        return
      }
      const state = authStatus(error)
      toast.error(t(state === 400 ? "invalidCode" : state === 429 ? "rateLimited" : "unavailable"))
      codeRef.current?.focus()
    } finally {
      if (!verified && !request.signal.aborted) {
        pending.current = null
        setStatus("idle")
      }
    }
  }

  const sendLabel =
    status === "sending"
      ? t("sending")
      : resendIn > 0
        ? tFields("resendIn", { seconds: resendIn })
        : tFields("sendCode")

  return (
    <div className="w-full">
      <div className="mb-8">
        <h1 className="font-title text-2xl leading-tight tracking-tight sm:text-3xl motion-safe:animate-in motion-safe:slide-in-from-bottom-1 motion-safe:duration-200 motion-safe:ease-out">
          {t("title")}
        </h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">{t("subtitle")}</p>
      </div>

      <form
        aria-label={t("formLabel")}
        noValidate
        onSubmit={handleSubmit}
        className="space-y-4 sm:space-y-5"
      >
        <EmailField
          id="register-email"
          value={email}
          onChange={handleEmailChange}
          error={errorMessage(errors.email)}
          disabled={status !== "idle"}
          inputRef={emailRef}
        />

        <PasswordField
          id="register-password"
          name="new-password"
          label={tFields("setPassword")}
          value={password}
          onChange={handlePasswordChange}
          error={errorMessage(errors.password)}
          autoComplete="new-password"
          disabled={codeSent || status !== "idle"}
          inputRef={passwordRef}
        />

        <CodeField
          id="register-code"
          value={code}
          onChange={handleCodeChange}
          error={errorMessage(errors.code)}
          onSend={handleSendCode}
          sendLabel={sendLabel}
          sendDisabled={resendIn > 0 || status !== "idle" || duplicateEmail}
          inputRef={codeRef}
        />

        {duplicateEmail ? (
          <Alert>
            <AlertTitle>{t("emailAlreadyRegistered")}</AlertTitle>
            <AlertDescription>{t("emailAlreadyRegisteredDescription")}</AlertDescription>
            <AlertAction>
              <Button asChild variant="outline" size="sm">
                <Link href="/login/" onClick={handleGoToLogin}>
                  {t("goToLogin")}
                </Link>
              </Button>
            </AlertAction>
          </Alert>
        ) : null}

        <Button type="submit" className="w-full" disabled={status !== "idle"}>
          {status === "submitting" ? (
            <>
              <Loader2 className="size-4 motion-safe:animate-spin" />
              {t("submitting")}
            </>
          ) : (
            t("submit")
          )}
        </Button>
      </form>

      <p className="mt-5 text-sm text-muted-foreground">
        {t("haveAccount")}{" "}
        <Link
          href="/login/"
          className="font-medium text-foreground underline underline-offset-4 hover:text-foreground/80"
        >
          {t("backToLogin")}
        </Link>
      </p>
    </div>
  )
}

export { RegisterForm }
