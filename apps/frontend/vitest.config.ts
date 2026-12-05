import { coverageConfigDefaults, defineConfig } from "vitest/config"
import react from "@vitejs/plugin-react"
import { react as reactProfile } from "@workspace/vitest-config"

export default defineConfig({
  ...reactProfile,
  plugins: [react()],
  // Vite 8 原生读取 tsconfig paths，不再需要 vite-tsconfig-paths（其 tsconfck 与 TS 6 peer 不兼容）。
  resolve: { tsconfigPaths: true },
  test: {
    ...reactProfile.test,
    // BFF_URL 在模块导入期读取；测试环境先给定值，避免用例隐式依赖源码里的开发兜底。
    env: { NEXT_PUBLIC_BFF_URL: "http://127.0.0.1:4000" },
    include: ["__tests__/**/*.test.{ts,tsx}"],
    setupFiles: ["./__tests__/setup.ts"],
    coverage: {
      ...reactProfile.test.coverage,
      include: ["src/**/*.ts", "src/**/*.tsx"],
      // 根布局是 Next 框架入口（html/body/metadata），不纳入单元覆盖率。
      exclude: [...coverageConfigDefaults.exclude, "src/app/layout.tsx"],
    },
  },
})
