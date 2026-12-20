import type { LucideIcon } from "lucide-react"
import type { messages } from "@workspace/i18n"
import {
  BookOpen,
  Bot,
  FileText,
  FolderOpen,
  Inbox,
  LayoutDashboard,
  Library,
  ListChecks,
  ScrollText,
  Settings,
  Workflow,
  Wrench,
} from "lucide-react"

import { DEFAULT_SPACE_ID, isSampleSpaceId, type PreviewSpace, type SpaceId } from "./sample-spaces"

/** 工作台页面在 workspace 文案命名空间下的标签键。 */
type WorkspacePageLabelKey = `pages.${keyof (typeof messages)["zh-CN"]["workspace"]["pages"]}`

type WorkspaceGroupId = "testing" | "knowledge" | "capability"

type WorkspacePagePlacement = "main" | "utility" | "footer"

export interface WorkspacePage {
  id: string
  labelKey: WorkspacePageLabelKey
  icon: LucideIcon
  /** 所属分组；概览、待办与设置没有分组标题。 */
  group: WorkspaceGroupId | null
  /** main 进主导航，utility 位于分隔线后，footer 固定在侧栏底部。 */
  placement: WorkspacePagePlacement
}

/**
 * 侧栏与占位页共用的唯一页面清单，顺序即展示顺序。
 * 图标只是导航的视觉锚点，不在占位页里重复出现。
 */
export const WORKSPACE_PAGES = [
  {
    id: "overview",
    labelKey: "pages.overview",
    icon: LayoutDashboard,
    group: null,
    placement: "main",
  },
  {
    id: "interfaces",
    labelKey: "pages.interfaces",
    icon: Library,
    group: "testing",
    placement: "main",
  },
  { id: "flows", labelKey: "pages.flows", icon: Workflow, group: "testing", placement: "main" },
  { id: "tasks", labelKey: "pages.tasks", icon: ListChecks, group: "testing", placement: "main" },
  { id: "reports", labelKey: "pages.reports", icon: FileText, group: "testing", placement: "main" },
  { id: "rules", labelKey: "pages.rules", icon: ScrollText, group: "knowledge", placement: "main" },
  {
    id: "scenes",
    labelKey: "pages.scenes",
    icon: FolderOpen,
    group: "knowledge",
    placement: "main",
  },
  {
    id: "knowledge",
    labelKey: "pages.knowledge",
    icon: BookOpen,
    group: "knowledge",
    placement: "main",
  },
  { id: "agents", labelKey: "pages.agents", icon: Bot, group: "capability", placement: "main" },
  {
    id: "toolkit",
    labelKey: "pages.toolkit",
    icon: Wrench,
    group: "capability",
    placement: "main",
  },
  { id: "inbox", labelKey: "pages.inbox", icon: Inbox, group: null, placement: "utility" },
  { id: "settings", labelKey: "pages.settings", icon: Settings, group: null, placement: "footer" },
] as const satisfies readonly WorkspacePage[]

export type WorkspacePageId = (typeof WORKSPACE_PAGES)[number]["id"]

/** 页面清单同时作为 ID、文案键与导航项的类型来源，避免另维护一份联合类型。 */
export type WorkspacePageEntry = (typeof WORKSPACE_PAGES)[number]

export const WORKSPACE_PAGE_IDS: readonly WorkspacePageId[] = WORKSPACE_PAGES.map((page) => page.id)

/** 默认页与未知 `page` 参数的回落目标。 */
export const DEFAULT_PAGE_ID: WorkspacePageId = "overview"

interface WorkspaceNavGroup {
  id: WorkspaceGroupId
  headingKey: `groups.${WorkspaceGroupId}`
  pages: WorkspacePageEntry[]
}

export interface WorkspaceNavigation {
  /** 无分组标题的入口（概览）。 */
  lead: readonly WorkspacePageEntry[]
  groups: readonly WorkspaceNavGroup[]
  /** 分隔线后的入口（待办）。 */
  utility: readonly WorkspacePageEntry[]
  /** 侧栏底部固定区的入口（设置）。 */
  footer: readonly WorkspacePageEntry[]
}

/**
 * 把页面清单折叠成分组结构；分组顺序按首次出现的顺序保留。
 * 放在模块级只计算一次，侧栏渲染时不重复分组。
 */
function buildWorkspaceNavigation(pages: readonly WorkspacePageEntry[]): WorkspaceNavigation {
  const lead: WorkspacePageEntry[] = []
  const groups: WorkspaceNavGroup[] = []
  const utility: WorkspacePageEntry[] = []
  const footer: WorkspacePageEntry[] = []

  for (const page of pages) {
    if (page.placement === "footer") {
      footer.push(page)
      continue
    }
    if (page.placement === "utility") {
      utility.push(page)
      continue
    }
    if (page.group === null) {
      lead.push(page)
      continue
    }
    const id = page.group
    let group = groups.find((candidate) => candidate.id === id)
    if (!group) {
      group = { id, headingKey: `groups.${id}`, pages: [] }
      groups.push(group)
    }
    group.pages.push(page)
  }

  return { lead, groups, utility, footer }
}

export const WORKSPACE_NAVIGATION = buildWorkspaceNavigation(WORKSPACE_PAGES)

export function isWorkspacePageId(value: string | null): value is WorkspacePageId {
  return value !== null && (WORKSPACE_PAGE_IDS as readonly string[]).includes(value)
}

/** 按 ID 取页面定义；ID 由 `isWorkspacePageId` 或类型约束保证合法，找不到说明清单与类型不同步。 */
export function getWorkspacePage(id: WorkspacePageId): WorkspacePageEntry {
  const match: WorkspacePageEntry | undefined = WORKSPACE_PAGES.find((page) => page.id === id)
  if (!match) {
    throw new Error(`Unknown workspace page: ${id}`)
  }
  return match
}

/** 只读取查询参数；`ReadonlyURLSearchParams` 与 `URLSearchParams` 都满足。 */
export interface SearchParamsReader {
  get(name: string): string | null
}

export interface WorkspaceQuery {
  space: SpaceId
  page: WorkspacePageId
  expired?: boolean
}

/**
 * 解析地址里的 `space` 与 `page`。
 * 未知值只在渲染时回落，不改写地址栏，避免产生额外的历史记录。
 */
export function resolveWorkspaceQuery(
  params: SearchParamsReader,
  previews: readonly PreviewSpace[] = [],
): WorkspaceQuery {
  const space = params.get("space")
  const page = params.get("page")
  const preview = previews.find((item) => item.id === space)
  // 临时空间随外壳卸载而失效，不把旧任务页误呈现为另一个项目的页面。
  if (space?.startsWith("preview-") && !preview) {
    return { space: DEFAULT_SPACE_ID, page: DEFAULT_PAGE_ID, expired: true }
  }
  return {
    space: isSampleSpaceId(space) ? space : (preview?.id ?? DEFAULT_SPACE_ID),
    page: isWorkspacePageId(page) ? page : DEFAULT_PAGE_ID,
  }
}

/** 工作台只有 `/workspace/` 一个静态路由，空间与页面都编码在查询参数里。 */
export function buildWorkspaceHref(space: SpaceId, page: WorkspacePageId): string {
  return `/workspace/?space=${space}&page=${page}`
}
