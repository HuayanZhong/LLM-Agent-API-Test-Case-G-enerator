import { createClient } from "@supabase/supabase-js"
import { describe, expect, it, vi } from "vitest"
import { createSupabaseClient } from "../providers/supabase-client.factory.ts"

vi.mock("@supabase/supabase-js", () => ({
  createClient: vi.fn<() => { auth: object }>(() => ({ auth: {} })),
}))

describe("createSupabaseClient", () => {
  it("传递项目地址与 publishable key，并关闭客户端侧会话管理", () => {
    createSupabaseClient({
      SUPABASE_URL: "https://example.supabase.co",
      SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
      BFF_UPSTREAM_TIMEOUT_MS: 10000,
    })

    expect(createClient).toHaveBeenCalledWith(
      "https://example.supabase.co",
      "sb_publishable_test",
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
        },
        global: { fetch: expect.any(Function) },
      },
    )
  })
})
