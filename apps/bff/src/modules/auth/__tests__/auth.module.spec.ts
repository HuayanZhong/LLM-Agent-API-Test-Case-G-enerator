import { Test } from "@nestjs/testing"
import { describe, expect, it } from "vitest"
import { BFF_CONFIG, type BffEnv } from "../../../config/config.ts"
import { AuthModule } from "../auth.module.ts"
import { AuthService } from "../services/auth.service.ts"
import { SessionService } from "../services/session.service.ts"
import { SessionStore } from "../providers/session.store.ts"
import {
  SUPABASE_CLIENT_FACTORY,
  type SupabaseClientFactory,
} from "../providers/supabase-client.factory.ts"

const TEST_CONFIG: BffEnv = {
  BFF_PORT: 4000,
  SUPABASE_URL: "https://example.supabase.co",
  SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
  BFF_INTERNAL_TOKEN: "t".repeat(32),
  BACKEND_URL: "http://127.0.0.1:5000",
}

describe("AuthModule", () => {
  it("注册 Supabase 客户端、会话存储与认证服务", async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AuthModule],
    })
      .overrideProvider(BFF_CONFIG)
      .useValue(TEST_CONFIG)
      .compile()

    expect(moduleRef.get(AuthService)).toBeInstanceOf(AuthService)
    expect(moduleRef.get(SessionService)).toBeInstanceOf(SessionService)
    expect(moduleRef.get(SessionStore)).toBeInstanceOf(SessionStore)
    expect(moduleRef.get(SessionStore).size).toBe(0)
    const createClient = moduleRef.get<SupabaseClientFactory>(SUPABASE_CLIENT_FACTORY)
    expect(createClient().auth).not.toBe(createClient().auth)
  })
})
