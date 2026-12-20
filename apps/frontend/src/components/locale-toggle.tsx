"use client"

import { useLocale, useTranslations } from "next-intl"
import { useTheme } from "next-themes"
import { GlassSelect } from "@workspace/ui/components/liquid-glass/glass-select"
import { LOCALES, LOCALE_META, isLocale } from "@workspace/i18n"

import { useLocalePreference } from "@/providers/locale-provider"

function LocaleToggle() {
  const locale = useLocale()
  const { resolvedTheme } = useTheme()
  const t = useTranslations("common")
  const { setLocale } = useLocalePreference()
  return (
    <GlassSelect
      key={resolvedTheme}
      integrated
      label={<span className="sr-only">{t("switchLanguage")}</span>}
      className="titlebar-language [-webkit-app-region:no-drag]"
      options={LOCALES.map((value) => ({ value, label: LOCALE_META[value].name }))}
      value={locale}
      onValueChange={(value) => {
        if (isLocale(value)) setLocale(value)
      }}
    />
  )
}

export { LocaleToggle }
