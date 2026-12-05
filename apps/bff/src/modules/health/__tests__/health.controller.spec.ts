import { Test } from "@nestjs/testing"
import { describe, expect, it } from "vitest"
import { AppModule } from "../../../app.module.ts"
import { BFF_CONFIG, type BffEnv } from "../../../config/config.ts"
import { HealthController } from "../controllers/health.controller.ts"

const TEST_CONFIG: BffEnv = {
  BFF_PORT: 4000,
  SUPABASE_URL: "https://example.supabase.co",
  SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
  BFF_INTERNAL_TOKEN: "t".repeat(32),
  BACKEND_URL: "http://127.0.0.1:5000",
}

describe("HealthController", () => {
  it("health 返回服务名", async () => {
    // 走 AppModule 完整装配；配置用固定值覆盖，测试不依赖 process.env。
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(BFF_CONFIG)
      .useValue(TEST_CONFIG)
      .compile()

    const controller = moduleRef.get(HealthController)
    expect(controller.health()).toEqual({ status: "ok", service: "bff" })
  })
})
