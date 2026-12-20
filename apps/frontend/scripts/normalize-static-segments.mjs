import { constants } from "node:fs"
import { copyFile, readFile, readdir } from "node:fs/promises"
import path from "node:path"
import { fileURLToPath } from "node:url"

/**
 * 兼容 Next 16.5.3 在 Windows 上错误嵌套的 RSC 段文件名，保留原资产；目标内容冲突则抛错。
 * 上游将 path.relative() 结果统一为 URL 分隔符后移除。
 * @param {string} root 静态导出目录
 */
export async function normalizeStaticSegments(root) {
  async function visit(directory, segmentRoot) {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      const source = path.join(directory, entry.name)
      if (entry.isDirectory() && entry.name !== "_next") {
        await visit(source, segmentRoot ?? (entry.name.startsWith("__next.") ? source : undefined))
      } else if (entry.isFile() && segmentRoot && entry.name.endsWith(".txt")) {
        const suffix = path.relative(segmentRoot, source).split(path.sep).join(".")
        const target = path.join(
          path.dirname(segmentRoot),
          `${path.basename(segmentRoot)}.${suffix}`,
        )
        try {
          await copyFile(source, target, constants.COPYFILE_EXCL)
        } catch (error) {
          // 重复执行允许复用相同内容，遇到冲突不能覆盖其他资产。
          if (error.code !== "EEXIST") throw error
          const [original, existing] = await Promise.all([readFile(source), readFile(target)])
          if (!original.equals(existing)) throw new Error(`Conflicting static segment: ${target}`)
        }
      }
    }
  }
  await visit(root)
}

if (import.meta.main) {
  await normalizeStaticSegments(fileURLToPath(new URL("../out/", import.meta.url)))
}
