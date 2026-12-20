/**
 * 工作台内置的示例空间。
 * 名称走 `workspace.spaces.items.<id>` 文案键；后续接入项目接口时替换本文件的数据来源。
 */
export interface SampleSpace {
  id: string
  nameKey: string
}

export const SAMPLE_SPACES = [
  { id: "orders", nameKey: "spaces.items.orders" },
  { id: "users", nameKey: "spaces.items.users" },
  { id: "payments", nameKey: "spaces.items.payments" },
] as const satisfies readonly SampleSpace[]

export type SampleSpaceId = (typeof SAMPLE_SPACES)[number]["id"]

export interface PreviewSpace {
  id: `preview-${string}`
  name: string
  description: string
}

export type WorkspaceSpace = PreviewSpace | { id: SampleSpaceId; name: string }
export type SpaceId = WorkspaceSpace["id"]

export const SAMPLE_SPACE_IDS: readonly SampleSpaceId[] = SAMPLE_SPACES.map((space) => space.id)

/** 默认空间取列表第一个；未知 `space` 参数也回落到它。 */
export const DEFAULT_SPACE_ID: SampleSpaceId = SAMPLE_SPACES[0].id

export function isSampleSpaceId(value: string | null): value is SampleSpaceId {
  return value !== null && (SAMPLE_SPACE_IDS as readonly string[]).includes(value)
}
