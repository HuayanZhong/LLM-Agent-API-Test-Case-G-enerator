import path from "node:path"
import { describe, expect, it } from "vitest"

import { readSources, type SourceEntry } from "./source-scan"

interface BoundaryViolation {
  file: string
  specifier: string
  reason: string
}

type Layer = { kind: "app" } | { kind: "feature"; domain: string } | { kind: "shared"; dir: string }

function layerOf(file: string): Layer {
  const segments = file.split("/")
  if (segments[0] === "app") return { kind: "app" }
  if (segments[0] === "features") return { kind: "feature", domain: segments[1] ?? "" }
  return { kind: "shared", dir: segments[0] ?? "" }
}

function extractSpecifiers(source: string): string[] {
  const patterns = [
    /\bfrom\s+["']([^"']+)["']/g,
    /\bimport\s+["']([^"']+)["']/g,
    /\bimport\s*\(\s*["']([^"']+)["']\s*\)/g,
  ]
  return patterns.flatMap((pattern) => [...source.matchAll(pattern)].map((match) => match[1]!))
}

function resolveSpecifier(file: string, specifier: string) {
  if (specifier.startsWith("@/")) {
    return { target: path.posix.normalize(specifier.slice(2)), relative: false }
  }
  if (specifier.startsWith(".")) {
    const directory = path.posix.dirname(file)
    return {
      target: path.posix.normalize(path.posix.join(directory, specifier)),
      relative: true,
    }
  }
  return undefined
}

function checkEdge(
  file: string,
  from: Layer,
  target: string,
  specifier: string,
  relative: boolean,
): BoundaryViolation | undefined {
  if (from.kind === "app") return undefined

  const to = layerOf(target)
  const base = { file, specifier }

  if (from.kind === "feature") {
    if (to.kind === "app") {
      return { ...base, reason: "feature 不能 import app 层" }
    }
    if (to.kind === "feature" && to.domain !== from.domain) {
      return { ...base, reason: `不能跨 feature import（${from.domain} → ${to.domain}）` }
    }
    if (relative && to.kind !== "feature") {
      return { ...base, reason: `相对 import 越出 features/${from.domain}/ 根目录` }
    }
    if (!relative && to.kind === "feature") {
      return { ...base, reason: "feature 内必须用相对 import，不能用 @/features/* 别名" }
    }
    return undefined
  }

  if (to.kind === "feature") {
    return { ...base, reason: `shared 层不能 import features/${to.domain}` }
  }
  if (to.kind === "app") {
    return { ...base, reason: "shared 层不能 import app" }
  }
  if (from.dir === "providers" && to.dir === "components") {
    return { ...base, reason: "providers 不能 import components" }
  }
  return undefined
}

function findBoundaryViolations(sources: SourceEntry[]): BoundaryViolation[] {
  const violations: BoundaryViolation[] = []

  for (const { file, source } of sources) {
    const from = layerOf(file)
    for (const specifier of extractSpecifiers(source)) {
      const resolved = resolveSpecifier(file, specifier)
      if (!resolved) continue
      // 解析到 src/ 外的相对导入（如 package.json）不是层间依赖。
      if (resolved.target === ".." || resolved.target.startsWith("../")) continue
      const violation = checkEdge(file, from, resolved.target, specifier, resolved.relative)
      if (violation) violations.push(violation)
    }
  }

  return violations
}

const pairs = (violations: BoundaryViolation[]) =>
  violations.map(({ file, specifier }) => [file, specifier])

describe("源码依赖边界", () => {
  it("真实 src 满足 app → features → shared 与 feature 内相对 import", () => {
    expect(findBoundaryViolations(readSources())).toEqual([])
  })

  it("允许 app 引用任意层、feature 引用本域与共享层、shared 引用 shared 与外部包", () => {
    const sources: SourceEntry[] = [
      {
        file: "app/page.tsx",
        source:
          'import { LoginForm } from "@/features/auth/components/login-form"\nimport { BFF_URL } from "@/config"',
      },
      { file: "app/layout.tsx", source: 'import "@workspace/ui/globals.css"' },
      {
        file: "features/auth/components/login-form.tsx",
        source:
          'import { login } from "../api/auth-api"\nimport { Button } from "@workspace/ui/components/button"',
      },
      {
        file: "features/auth/api/auth-api.ts",
        source: 'import { bffClient } from "@/lib/bff-client"',
      },
      {
        file: "components/app-titlebar.tsx",
        source: 'import { LocaleToggle } from "./locale-toggle"',
      },
      {
        file: "components/locale-toggle.tsx",
        source: 'import { useLocalePreference } from "@/providers/locale-provider"',
      },
      { file: "config/index.ts", source: 'import packageJson from "../../package.json"' },
    ]

    expect(findBoundaryViolations(sources)).toEqual([])
  })

  it("拦截 feature 别名引用、跨 feature 与 feature → app", () => {
    const sources: SourceEntry[] = [
      {
        file: "features/auth/hooks/use-session.ts",
        source: 'import { getSession } from "@/features/auth/api/auth-api"',
      },
      {
        file: "features/auth/api/auth-api.ts",
        source: 'import { listCases } from "@/features/cases/api/cases-api"',
      },
      { file: "features/auth/api/auth-api.ts", source: 'import Page from "@/app/page"' },
      {
        file: "features/auth/hooks/use-session.ts",
        source: 'import { listCases } from "@/lib/../features/cases/api/cases-api"',
      },
    ]

    expect(pairs(findBoundaryViolations(sources))).toEqual([
      ["features/auth/hooks/use-session.ts", "@/features/auth/api/auth-api"],
      ["features/auth/api/auth-api.ts", "@/features/cases/api/cases-api"],
      ["features/auth/api/auth-api.ts", "@/app/page"],
      ["features/auth/hooks/use-session.ts", "@/lib/../features/cases/api/cases-api"],
    ])
  })

  it("拦截越出 feature 根目录的相对 import 与 shared 反向依赖", () => {
    const sources: SourceEntry[] = [
      {
        file: "features/auth/components/login-form.tsx",
        source: 'import { bffClient } from "../../../lib/bff-client"',
      },
      {
        file: "features/auth/components/login-form.tsx",
        source: 'import { listCases } from "../../cases/api/cases-api"',
      },
      {
        file: "components/app-titlebar.tsx",
        source: 'import { LoginForm } from "@/features/auth/components/login-form"',
      },
      { file: "providers/theme-provider.tsx", source: 'import Page from "@/app/page"' },
      {
        file: "providers/locale-provider.tsx",
        source: 'import { AppTitlebar } from "@/components/app-titlebar"',
      },
      {
        file: "components/app-titlebar.tsx",
        source: 'import { LoginForm } from "@/components/../features/auth/components/login-form"',
      },
    ]

    expect(pairs(findBoundaryViolations(sources))).toEqual([
      ["features/auth/components/login-form.tsx", "../../../lib/bff-client"],
      ["features/auth/components/login-form.tsx", "../../cases/api/cases-api"],
      ["components/app-titlebar.tsx", "@/features/auth/components/login-form"],
      ["providers/theme-provider.tsx", "@/app/page"],
      ["providers/locale-provider.tsx", "@/components/app-titlebar"],
      ["components/app-titlebar.tsx", "@/components/../features/auth/components/login-form"],
    ])
  })
})
