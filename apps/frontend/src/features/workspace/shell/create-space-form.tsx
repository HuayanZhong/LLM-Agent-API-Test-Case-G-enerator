"use client"

import { useEffect, useId, useRef, useState, type FormEvent } from "react"
import { ArrowRight, FolderPlus } from "lucide-react"
import { useTranslations } from "next-intl"

import { LOCALES, messages } from "@workspace/i18n"
import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import { Label } from "@workspace/ui/components/label"
import { Textarea } from "@workspace/ui/components/textarea"

import type { WorkspaceSpace } from "../lib/sample-spaces"

const NAME_LIMIT = 40
const DESCRIPTION_LIMIT = 160

function normalized(name: string) {
  return name.trim().normalize("NFKC").toLowerCase()
}

// 预留示例空间的所有译名，避免用户切换界面语言后两个项目同名。
const sampleNames = LOCALES.flatMap((locale) =>
  Object.values(messages[locale].workspace.spaces.items).map(normalized),
)

interface CreateSpaceFormProps {
  initialName: string
  spaces: readonly WorkspaceSpace[]
  onCreate: (name: string, description: string) => void
  onCancel: () => void
}

function CreateSpaceForm({ initialName, spaces, onCreate, onCancel }: CreateSpaceFormProps) {
  const t = useTranslations("workspace.create")
  const id = useId()
  const nameField = useRef<HTMLInputElement>(null)
  const descriptionField = useRef<HTMLTextAreaElement>(null)
  const [name, setName] = useState(initialName)
  const [description, setDescription] = useState("")
  const [submitted, setSubmitted] = useState(false)

  // 从搜索列表切到表单时，Popover 本身不会重新挂载。
  useEffect(() => {
    nameField.current?.focus()
  }, [])

  const key = normalized(name)
  function validateName() {
    if (!key) return t("required")
    if (Array.from(name.trim()).length > NAME_LIMIT) return t("nameLimit", { max: NAME_LIMIT })
    if (sampleNames.includes(key) || spaces.some((space) => normalized(space.name) === key)) {
      return t("duplicate")
    }
    return null
  }
  const nameError = validateName()
  const descriptionError = Array.from(description.trim()).length > DESCRIPTION_LIMIT

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitted(true)
    if (nameError) {
      nameField.current?.focus()
      return
    }
    if (descriptionError) {
      descriptionField.current?.focus()
      return
    }
    onCreate(name.trim(), description.trim())
  }

  return (
    <form
      onSubmit={submit}
      aria-label={t("title")}
      className="space-y-4 overflow-y-auto p-4 motion-safe:animate-in motion-safe:fade-in motion-safe:duration-150"
    >
      <div>
        <h2 className="flex items-center gap-2 font-semibold">
          <FolderPlus aria-hidden="true" className="size-4" />
          {t("title")}
        </h2>
        <p className="mt-1.5 text-xs leading-5 text-muted-foreground">{t("note")}</p>
      </div>
      <div className="space-y-2">
        <Label htmlFor={id}>{t("name")}</Label>
        <Input
          id={id}
          ref={nameField}
          autoComplete="off"
          aria-required="true"
          aria-invalid={submitted && !!nameError}
          aria-describedby={submitted && nameError ? id + "-error" : undefined}
          placeholder={t("namePlaceholder")}
          value={name}
          onChange={(event) => setName(event.target.value)}
          onKeyDown={(event) => {
            // 候选字确认不能触发表单的隐式提交并创建项目。
            if (event.key === "Enter" && event.nativeEvent.isComposing) event.preventDefault()
          }}
        />
        {submitted && nameError && (
          <p id={id + "-error"} role="alert" className="text-xs text-destructive">
            {nameError}
          </p>
        )}
      </div>
      <div className="space-y-2">
        <Label htmlFor={id + "-description"}>{t("description")}</Label>
        <Textarea
          className="max-h-36 resize-y"
          ref={descriptionField}
          id={id + "-description"}
          autoComplete="off"
          value={description}
          aria-invalid={submitted && descriptionError}
          aria-describedby={submitted && descriptionError ? id + "-description-error" : undefined}
          placeholder={t("descriptionPlaceholder")}
          onChange={(event) => setDescription(event.target.value)}
        />
        {submitted && descriptionError && (
          <p id={id + "-description-error"} role="alert" className="text-xs text-destructive">
            {t("descriptionLimit", { max: DESCRIPTION_LIMIT })}
          </p>
        )}
      </div>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel}>
          {t("cancel")}
        </Button>
        <Button type="submit">
          {t("submit")}
          <ArrowRight aria-hidden="true" />
        </Button>
      </div>
    </form>
  )
}

export { CreateSpaceForm }
