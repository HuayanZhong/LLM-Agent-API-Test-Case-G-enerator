"use client"

import * as React from "react"
import { toast } from "sonner"

import type { AuthErrors, AuthField } from "../_lib/validate-auth"

const FOCUS_ORDER: AuthField[] = ["email", "password", "code"]

interface FieldErrorToast {
  title: string
  description?: string
}

/** 认证表单共用：写入字段错误、聚焦首个无效字段，并用 Toast 汇总。 */
export function useAuthFieldErrors(defaults: FieldErrorToast) {
  const [errors, setErrors] = React.useState<AuthErrors>({})
  const refs = {
    email: React.useRef<HTMLInputElement>(null),
    password: React.useRef<HTMLInputElement>(null),
    code: React.useRef<HTMLInputElement>(null),
  }

  function present(nextErrors: AuthErrors, override?: FieldErrorToast) {
    setErrors(nextErrors)
    // 把焦点送到第一个错误字段，键盘用户不用再手动找。
    const first = FOCUS_ORDER.find((field) => nextErrors[field])
    if (first) refs[first].current?.focus()
    // 表单级错误用 Toast 汇总；字段级错误仍留在输入框下方。
    toast.error(override?.title ?? defaults.title, {
      description: override?.description ?? defaults.description,
    })
  }

  return { errors, setErrors, present, refs }
}
