import { readChangesets } from "@changesets/read"
import process from "node:process"

// changesets/action v2.1.2 在运行版本脚本前用旧解析器读取 Changeset：
// 顶层 `_` 会被当成包名并报 invalid release type，所以发布前先挡住。
// 读取复用 @changesets/read，与 CLI 使用同一份解析结果，不做 Markdown 正则扫描。
export async function findIncompatibleChangesets(cwd = process.cwd()) {
  const changesets = await readChangesets(cwd)
  return changesets
    .filter((changeset) => changeset.metadata != null)
    .map((changeset) => changeset.id)
    .sort()
}

function report(ids) {
  console.error("以下 Changeset 使用了当前 Release Action 不支持的 `_` 元数据：")
  for (const id of ids) console.error(`  - .changeset/${id}.md`)
  console.error(
    "Release Action v2.1.2 会在运行版本脚本前把 `_` 当成包名并失败。请改用标准 frontmatter（包名 + major/minor/patch）和 Markdown 摘要；确认升级 Release Action 后再启用 `_`。",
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
