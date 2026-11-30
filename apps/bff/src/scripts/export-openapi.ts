import { readFile, writeFile } from "node:fs/promises"
import { resolve } from "node:path"
import { NestFactory } from "@nestjs/core"
import { SwaggerModule } from "@nestjs/swagger"
import { AppModule } from "../app.module.ts"
import { openApiConfig } from "../config/openapi.ts"

/**
 * 把 `/docs-json` 的同一份文档落盘为仓库文件，供 Apifox 等工具从 Git 导入。
 * 只装配容器，不监听端口；缺 env 时填占位值，导出过程不访问 Supabase。
 */
process.env.SUPABASE_URL ??= "https://example.supabase.co"
process.env.SUPABASE_PUBLISHABLE_KEY ??= "sb_publishable_export"
process.env.BFF_INTERNAL_TOKEN ??= "x".repeat(32)

const packageRoot = resolve(import.meta.dirname, "../..")
const app = await NestFactory.create(AppModule, { logger: false })

try {
  const document = SwaggerModule.createDocument(app, openApiConfig)
  // 版本号以 package.json 为准，避免文档里的手写版本漂移。
  const pkg = JSON.parse(await readFile(resolve(packageRoot, "package.json"), "utf8")) as {
    version: string
  }
  document.info.version = pkg.version

  const output = resolve(packageRoot, "openapi.json")
  await writeFile(output, `${JSON.stringify(document, null, 2)}\n`, "utf8")
  console.log(`OpenAPI 已写入 ${output}`)
} finally {
  await app.close()
}
