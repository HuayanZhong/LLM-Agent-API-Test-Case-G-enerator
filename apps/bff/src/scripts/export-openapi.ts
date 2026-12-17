import { writeFile } from "node:fs/promises"
import { resolve } from "node:path"
import { NestFactory } from "@nestjs/core"
import { AppModule } from "../app.module.ts"
import { createOpenApiDocument } from "../config/openapi.ts"

/** 导出快照时缺 env 填占位值：只装配容器，不访问 Supabase。 */
export function fillExportEnv(env: NodeJS.ProcessEnv = process.env): void {
  env.SUPABASE_URL ??= "https://example.supabase.co"
  env.SUPABASE_PUBLISHABLE_KEY ??= "sb_publishable_export"
  env.BFF_INTERNAL_TOKEN ??= "x".repeat(32)
}

/** 只装配容器、不监听端口，生成与运行时 `/docs-json` 同一份文档文本。 */
export async function renderOpenApiSnapshot(): Promise<string> {
  const app = await NestFactory.create(AppModule, { logger: false })
  try {
    return `${JSON.stringify(createOpenApiDocument(app), null, 2)}\n`
  } finally {
    await app.close()
  }
}

if (import.meta.main) {
  fillExportEnv()
  const packageRoot = resolve(import.meta.dirname, "../..")
  const output = resolve(packageRoot, "openapi.json")
  await writeFile(output, await renderOpenApiSnapshot(), "utf8")
  console.log(`OpenAPI 已写入 ${output}`)
}
