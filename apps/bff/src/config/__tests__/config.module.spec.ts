import { Test } from "@nestjs/testing"
import { afterEach, describe, expect, it } from "vitest"
import { BFF_CONFIG } from "../config.ts"
import { ConfigModule } from "../config.module.ts"

const ENV_VALUES = {
  BFF_PORT: "4100",
  SUPABASE_URL: "https://example.supabase.co",
  SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
  BFF_INTERNAL_TOKEN: "t".repeat(32),
  BFF_UPSTREAM_TIMEOUT_MS: "10000",
}

describe("ConfigModule", () => {
  const previousValues = Object.fromEntries(
    Object.keys(ENV_VALUES).map((key) => [key, process.env[key]]),
  )

  afterEach(() => {
    for (const [key, value] of Object.entries(previousValues)) {
      if (value === undefined) {
        delete process.env[key]
      } else {
        process.env[key] = value
      }
    }
  })

  it("从 process.env 解析出配置并暴露 BFF_CONFIG", async () => {
    Object.assign(process.env, ENV_VALUES)

    const moduleRef = await Test.createTestingModule({
      imports: [ConfigModule],
    }).compile()

    expect(moduleRef.get(BFF_CONFIG).BFF_PORT).toBe(4100)
  })
})
