import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import { describe, it } from "node:test"
import { fileURLToPath } from "node:url"
import { findIncompatibleChangesets } from "../check-changesets.mjs"

const scriptPath = fileURLToPath(new URL("../check-changesets.mjs", import.meta.url))

const valid = (summary = "修复登录") => `---\n"frontend": patch\n---\n\n${summary}\n`
const invalid = (pr = 123, summary = "摘要") =>
  `---\n"frontend": patch\n_:\n  pr: ${pr}\n---\n\n${summary}\n`
const quoted = (commit = "abc1234", summary = "摘要") =>
  `---\n"frontend": patch\n"_":\n  commit: ${commit}\n---\n\n${summary}\n`

async function withRoot(files, fn) {
  const root = await mkdtemp(path.join(os.tmpdir(), "check-changesets-"))
  await mkdir(path.join(root, ".changeset"), { recursive: true })
  await Promise.all(
    Object.entries(files).map(([name, content]) =>
      writeFile(path.join(root, ".changeset", name), content),
    ),
  )
  try {
    return await fn(root)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

async function check(files) {
  return withRoot(files, (root) => findIncompatibleChangesets(root))
}

describe("findIncompatibleChangesets", () => {
  it("允许普通 Changeset", async () => {
    assert.deepEqual(await check({ "plain.md": valid() }), [])
  })

  it("允许空 Changeset", async () => {
    assert.deepEqual(await check({ "empty.md": "---\n---\n\n无版本变化\n" }), [])
  })

  it("允许正文提到 _:，只看解析后的元数据", async () => {
    assert.deepEqual(
      await check({ "body.md": valid("说明 `_:` 写法，但 frontmatter 没有使用。") }),
      [],
    )
  })

  it("拦截 frontmatter 中的 _ 元数据", async () => {
    assert.deepEqual(await check({ "meta.md": invalid() }), ["meta"])
  })

  it("拦截带引号的 _ 键", async () => {
    assert.deepEqual(await check({ "quoted.md": quoted() }), ["quoted"])
  })

  it("按文件名排序返回全部不兼容项", async () => {
    assert.deepEqual(
      await check({
        "z.md": invalid(2),
        "a.md": invalid(1),
        "ok.md": valid("正常"),
      }),
      ["a", "z"],
    )
  })
})

describe("check-changesets CLI", () => {
  it("不兼容时列出文件、给出改写提示并退出 1", async () => {
    await withRoot({ "meta.md": invalid() }, (root) => {
      const result = spawnSync(process.execPath, [scriptPath], { cwd: root, encoding: "utf8" })
      assert.equal(result.status, 1)
      assert.match(result.stderr, /\.changeset\/meta\.md/)
      assert.match(result.stderr, /Release Action v2\.1\.2/)
      assert.match(result.stderr, /标准 frontmatter/)
    })
  })

  it("兼容时退出 0", async () => {
    await withRoot({ "plain.md": valid("修复") }, (root) => {
      const result = spawnSync(process.execPath, [scriptPath], { cwd: root, encoding: "utf8" })
      assert.equal(result.status, 0)
      assert.match(result.stdout, /兼容当前 Release Action/)
    })
  })
})
