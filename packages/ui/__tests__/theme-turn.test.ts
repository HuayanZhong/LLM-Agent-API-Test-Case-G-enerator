import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const sweep = vi.hoisted(() => ({
  sweepFrom: vi.fn<() => { at: { x: number; y: number } }>(() => ({ at: { x: 0, y: 0 } })),
  sweepPage: vi.fn<(options: { change: () => void }) => boolean>(),
}))

vi.mock("../src/components/liquid-glass/glass-sweep", () => sweep)

import { turnGlassTheme } from "../src/lib/liquid-glass/theme-turn"

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

describe("turnGlassTheme", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.stubGlobal("matchMedia", () => ({ matches: false }))
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it("光带未就绪时连续切换只提交最后一次选择，旧光带结束不会覆盖", async () => {
    const control = document.createElement("button")
    const changes: string[] = []
    let finishSweep: (() => void) | undefined
    sweep.sweepPage
      .mockImplementationOnce((options) => {
        finishSweep = options.change
        return true
      })
      .mockImplementationOnce(() => false)

    turnGlassTheme("dark", control, () => changes.push("dark"))
    turnGlassTheme("light", control, () => changes.push("light"))
    await flush()

    expect(changes).toEqual(["light"])
    finishSweep?.()
    expect(changes).toEqual(["light"])
  })

  it("减少动态效果时立即提交", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true }))
    const changes: string[] = []

    turnGlassTheme("dark", document.createElement("button"), () => changes.push("dark"))

    expect(changes).toEqual(["dark"])
    expect(sweep.sweepPage).not.toHaveBeenCalled()
  })
})
