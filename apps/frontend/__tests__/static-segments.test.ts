import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"
import { afterEach, describe, expect, it } from "vitest"
import { normalizeStaticSegments } from "../scripts/normalize-static-segments.mjs"

const roots: string[] = []
afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })))
})

async function fixture() {
  const root = await mkdtemp(path.join(tmpdir(), "frontend-static-segments-"))
  roots.push(root)
  const source = path.join(root, "register", "__next.!group", "register", "__PAGE__.txt")
  await mkdir(path.dirname(source), { recursive: true })
  await writeFile(source, "segment payload")
  const target = path.join(root, "register", "__next.!group.register.__PAGE__.txt")
  return { root, source, target }
}

describe("Windows 静态段导出兼容", () => {
  it("为嵌套导出补齐客户端请求的平面文件，保留原文件且可重复执行", async () => {
    const { root, source, target } = await fixture()
    const tree = path.join(root, "register", "__next._tree.txt")
    await writeFile(tree, "tree payload")
    await normalizeStaticSegments(root)
    await normalizeStaticSegments(root)
    expect(await readFile(target, "utf8")).toBe("segment payload")
    expect(await readFile(source, "utf8")).toBe("segment payload")
    expect(await readFile(tree, "utf8")).toBe("tree payload")
  })

  it("目标已有不同内容时失败，防止覆盖其他静态资产", async () => {
    const { root, target } = await fixture()
    await writeFile(target, "different payload")
    await expect(normalizeStaticSegments(root)).rejects.toThrow("Conflicting static segment")
    expect(await readFile(target, "utf8")).toBe("different payload")
  })
})
