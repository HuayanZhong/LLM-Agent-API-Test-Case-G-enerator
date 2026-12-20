import { defineConfig } from "vitest/config"
import react from "@vitejs/plugin-react"
import { playwright } from "@vitest/browser-playwright"
import { storybookTest } from "@storybook/addon-vitest/vitest-plugin"
import { react as reactProfile } from "@workspace/vitest-config"

// 共享 profile 的 95% 门槛只适用于 jsdom 单元测试；story 覆盖率会拉低整体比例，
// 保留门槛会让 test:storybook 的覆盖率运行失败。门槛改由 test 脚本显式传入。
const { thresholds: _thresholds, ...sharedCoverage } = reactProfile.test.coverage

// 插件是异步工厂，且只在 Vitest 进程内加载 Storybook 配置；非测试进程返回空数组。
const storybookPlugins = await storybookTest({ configDir: ".storybook" })

export default defineConfig({
  ...reactProfile,
  plugins: [react()],
  // Vite 8 原生读取 tsconfig paths，不再需要 vite-tsconfig-paths（其 tsconfck 与 TS 6 peer 不兼容）。
  resolve: { tsconfigPaths: true },
  test: {
    ...reactProfile.test,
    // 共享 profile 为没有测试的包放行空跑；本包两个 project 都有用例，空跑应失败。
    passWithNoTests: false,
    coverage: {
      ...sharedCoverage,
      include: ["src/**/*.ts", "src/**/*.tsx"],
      // click-spark / scanner 是 CLI 拉入的第三方动效实现(canvas / WebGL 渲染,jsdom 不可测),
      // 这里只排除行覆盖率；浏览器 project 由对应 stories 渲染与点击。
      exclude: [
        "src/components/click-spark.tsx",
        "src/components/scanner.tsx",
        // 上游 WebGL、快照和弹簧通过浏览器验收，jsdom 不包含 GPU。
        "src/components/liquid-glass/**",
        "src/lib/liquid-glass/**",
        "src/lib/pixel-toggle/**",
        // dropdown-menu 是 CLI 拉入的 Radix 组合原语,本包只做 re-export;
        // 行覆盖率排除，交互由 dropdown-menu stories 在浏览器 project 中覆盖。
        "src/components/dropdown-menu.tsx",
      ],
    },
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          include: ["__tests__/**/*.test.{ts,tsx}"],
          setupFiles: ["./__tests__/setup.ts"],
        },
      },
      {
        extends: true,
        plugins: storybookPlugins,
        test: {
          name: "storybook",
          browser: {
            enabled: true,
            headless: true,
            // CI 没有独立显卡；仅测试浏览器允许 SwiftShader 执行真实 WebGL。
            provider: playwright({ launchOptions: { args: ["--enable-unsafe-swiftshader"] } }),
            instances: [{ browser: "chromium" }],
          },
        },
      },
    ],
  },
})
