import { readChangesets } from "@changesets/read"
import process from "node:process"

// 保持仓库的标准 frontmatter 约定，升级 Action 后也不自动启用 `_` 元数据。
// 读取复用 @changesets/read，与 CLI 使用同一份解析结果，不做 Markdown 正则扫描。
export async function findIncompatibleChangesets(cwd = process.cwd()) {
  const changesets = await readChangesets(cwd)
  return changesets
    .filter((changeset) => changeset.metadata != null)
    .map((changeset) => changeset.id)
    .sort()
}

function report(ids) {
  console.error("以下 Changeset 使用了仓库约定不启用的 `_` 元数据：")
  for (const id of ids) console.error(`  - .changeset/${id}.md`)
  console.error(
    "请使用标准 frontmatter（包名 + major/minor/patch）和 Markdown 摘要；启用 `_` 元数据需要单独调整仓库约定和校验。",
  )
}

async function main() {
  let ids
  try {
    ids = await findIncompatibleChangesets()
  } catch (error) {
    console.error(`无法读取 Changeset：${error.message}`)
    process.exitCode = 1
    return
  }
  if (ids.length === 0) {
    console.log("Changeset 格式兼容当前 Release Action")
    return
  }
  report(ids)
  process.exitCode = 1
}

if (import.meta.main) await main()
