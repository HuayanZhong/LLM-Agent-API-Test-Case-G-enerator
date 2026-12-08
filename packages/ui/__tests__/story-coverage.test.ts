// @vitest-environment node
import { existsSync, readdirSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

// 组件与 story 都按平铺、同名结构维护；所有脚本都从包根启动。
const packageRoot = process.cwd()

// 新增组件时缺少同名 story 会在这里失败，避免组件悄悄失去 Storybook 浏览器测试与 a11y 扫描。
describe("组件 story 覆盖", () => {
  it("src/components 下每个组件都有同名 story", () => {
    const componentNames = readdirSync(join(packageRoot, "src/components"))
      .filter((file) => file.endsWith(".tsx"))
      .map((file) => file.replace(/\.tsx$/, ""))

    const missing = componentNames.filter(
      (name) => !existsSync(join(packageRoot, "stories", `${name}.stories.tsx`)),
    )

    expect(missing).toEqual([])
  })
})
