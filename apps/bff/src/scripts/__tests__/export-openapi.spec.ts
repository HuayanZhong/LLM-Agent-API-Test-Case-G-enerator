import { readFile } from "node:fs/promises"
import { afterEach, describe, expect, it, vi } from "vitest"
import { fillExportEnv, renderOpenApiSnapshot } from "../export-openapi.ts"

describe("export-openapi", () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it("缺 env 时填占位值，已有值不覆盖", () => {
    const env: NodeJS.ProcessEnv = { SUPABASE_URL: "https://kept.supabase.co" }
    fillExportEnv(env)

    expect(env.SUPABASE_URL).toBe("https://kept.supabase.co")
    expect(env.SUPABASE_PUBLISHABLE_KEY).toBeTruthy()
    expect(env.BFF_INTERNAL_TOKEN?.length).toBeGreaterThanOrEqual(32)
  })

  it("渲染的快照与仓库已有的 openapi.json 一致", async () => {
    vi.stubEnv("SUPABASE_URL", "https://example.supabase.co")
    vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test")
    vi.stubEnv("BFF_INTERNAL_TOKEN", "t".repeat(32))

    const rendered = await renderOpenApiSnapshot()
    const committed = await readFile(new URL("../../../openapi.json", import.meta.url), "utf8")
    expect(JSON.parse(rendered)).toEqual(JSON.parse(committed))
  })
})
