import { Test } from "@nestjs/testing"
import { describe, expect, it } from "vitest"
import { AppModule } from "../../../app.module.ts"
import { BFF_CONFIG } from "../../../config/config.ts"
import { TEST_CONFIG } from "../../../config/__tests__/test-config.ts"
import { HealthController } from "../controllers/health.controller.ts"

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
