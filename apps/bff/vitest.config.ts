import { coverageConfigDefaults, defineConfig } from "vitest/config"
import { base } from "@workspace/vitest-config"

export default defineConfig({
  ...base,
  resolve: { tsconfigPaths: true },
  test: {
    ...base.test,
    include: ["src/**/*.spec.ts"],
    coverage: {
      ...base.test.coverage,
      include: ["src/**/*.ts"],
      // main.ts 顶层 await 会启动服务；测试目录与测试辅助不属于应用源码。
      exclude: [...coverageConfigDefaults.exclude, "src/main.ts", "src/**/__tests__/**"],
    },
  },
})
