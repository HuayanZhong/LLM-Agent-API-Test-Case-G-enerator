import { describe, expect, it } from "vitest"

import {
  DEFAULT_PAGE_ID,
  WORKSPACE_NAVIGATION,
  WORKSPACE_PAGES,
  WORKSPACE_PAGE_IDS,
  buildWorkspaceHref,
  isWorkspacePageId,
  resolveWorkspaceQuery,
} from "@/features/workspace/lib/navigation"
import {
  DEFAULT_SPACE_ID,
  SAMPLE_SPACES,
  SAMPLE_SPACE_IDS,
  isSampleSpaceId,
} from "@/features/workspace/lib/sample-spaces"

describe("工作台导航模型", () => {
  it("页面顺序与分组固定", () => {
    expect(WORKSPACE_PAGE_IDS).toEqual([
      "overview",
      "interfaces",
      "flows",
      "tasks",
      "reports",
      "rules",
      "scenes",
      "knowledge",
      "agents",
      "toolkit",
      "inbox",
      "settings",
    ])

    expect(WORKSPACE_NAVIGATION.lead.map((page) => page.id)).toEqual(["overview"])
    expect(
      WORKSPACE_NAVIGATION.groups.map((group) => ({
        id: group.id,
        headingKey: group.headingKey,
        pages: group.pages.map((page) => page.id),
      })),
    ).toEqual([
      {
        id: "testing",
        headingKey: "groups.testing",
        pages: ["interfaces", "flows", "tasks", "reports"],
      },
      { id: "knowledge", headingKey: "groups.knowledge", pages: ["rules", "scenes", "knowledge"] },
      { id: "capability", headingKey: "groups.capability", pages: ["agents", "toolkit"] },
    ])
    expect(WORKSPACE_NAVIGATION.utility.map((page) => page.id)).toEqual(["inbox"])
    expect(WORKSPACE_NAVIGATION.footer.map((page) => page.id)).toEqual(["settings"])
    // 分组结构折叠的是同一份清单，不重复维护页面数据。
    expect(WORKSPACE_NAVIGATION.groups.flatMap((group) => group.pages).length).toBe(
      WORKSPACE_PAGES.length - 3,
    )
  })

  it("每个页面都有文案键与图标", () => {
    for (const page of WORKSPACE_PAGES) {
      expect(page.labelKey).toMatch(/^pages\.[a-z]+$/)
      expect(page.icon).toBeDefined()
    }
    expect(new Set(WORKSPACE_PAGE_IDS).size).toBe(WORKSPACE_PAGE_IDS.length)
  })

  it("示例空间为三个固定 ID，默认取第一个", () => {
    expect(SAMPLE_SPACE_IDS).toEqual(["orders", "users", "payments"])
    expect(DEFAULT_SPACE_ID).toBe("orders")
    expect(SAMPLE_SPACES[0].nameKey).toBe("spaces.items.orders")
  })
})

describe("查询参数解析", () => {
  it("读取合法的 space 与 page", () => {
    expect(resolveWorkspaceQuery(new URLSearchParams("space=users&page=reports"))).toEqual({
      space: "users",
      page: "reports",
    })
  })

  it("缺少参数时回落到默认空间与概览", () => {
    expect(resolveWorkspaceQuery(new URLSearchParams(""))).toEqual({
      space: DEFAULT_SPACE_ID,
      page: DEFAULT_PAGE_ID,
    })
  })

  it("未知 space 与 page 分别回落，另一个仍保留", () => {
    expect(resolveWorkspaceQuery(new URLSearchParams("space=ghost&page=reports"))).toEqual({
      space: "orders",
      page: "reports",
    })
    expect(resolveWorkspaceQuery(new URLSearchParams("space=payments&page=ghost"))).toEqual({
      space: "payments",
      page: "overview",
    })
  })

  it("ID 守卫拒绝空值与大小写不符", () => {
    expect(isSampleSpaceId(null)).toBe(false)
    expect(isSampleSpaceId("ORDERS")).toBe(false)
    expect(isSampleSpaceId("orders")).toBe(true)
    expect(isWorkspacePageId(null)).toBe(false)
    expect(isWorkspacePageId("Overview")).toBe(false)
    expect(isWorkspacePageId("settings")).toBe(true)
  })
})

describe("工作台地址生成", () => {
  it("把空间与页面编码成查询参数", () => {
    expect(buildWorkspaceHref("payments", "toolkit")).toBe(
      "/workspace/?space=payments&page=toolkit",
    )
  })
})
