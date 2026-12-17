import { describe, expect, it, vi } from "vitest"
import { fetchWithTimeout } from "../utils/fetch-with-timeout.ts"

describe("fetchWithTimeout", () => {
  it("未传 signal 时挂上超时信号", async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 204 }))
    const wrapped = fetchWithTimeout(250, fetchImpl)

    await wrapped("https://example.supabase.co/auth/v1/user", { method: "GET" })

    const [, init] = fetchImpl.mock.calls[0]!
    expect(init?.signal).toBeInstanceOf(AbortSignal)
    expect(init?.signal?.aborted).toBe(false)
    expect(init?.method).toBe("GET")
  })

  it("调用方自带 signal 时与超时信号合并，外部取消仍然生效", async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 204 }))
    const wrapped = fetchWithTimeout(250, fetchImpl)
    const controller = new AbortController()

    await wrapped("https://example.supabase.co/auth/v1/user", { signal: controller.signal })

    const signal = fetchImpl.mock.calls[0]![1]?.signal
    expect(signal).toBeInstanceOf(AbortSignal)
    expect(signal).not.toBe(controller.signal)
    controller.abort()
    expect(signal?.aborted).toBe(true)
  })

  it("自带 signal 也保留超时上限", async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 204 }))
    const wrapped = fetchWithTimeout(5, fetchImpl)
    const controller = new AbortController()

    await wrapped("https://example.supabase.co/auth/v1/user", { signal: controller.signal })

    const signal = fetchImpl.mock.calls[0]![1]?.signal
    await new Promise<void>((resolve) => {
      if (signal?.aborted) resolve()
      else signal?.addEventListener("abort", () => resolve(), { once: true })
    })
    expect(signal?.aborted).toBe(true)
    expect(controller.signal.aborted).toBe(false)
  })
})
