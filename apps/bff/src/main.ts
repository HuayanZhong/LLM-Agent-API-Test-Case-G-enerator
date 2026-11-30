import { StandardSchemaValidationPipe } from "@nestjs/common"
import { NestFactory } from "@nestjs/core"
import { SwaggerModule } from "@nestjs/swagger"
import { AppModule } from "./app.module.ts"
import { BFF_CONFIG, type BffEnv } from "./config/config.ts"
import { corsOptions } from "./config/cors.ts"
import { API_DOCS_PATH, openApiConfig } from "./config/openapi.ts"

async function bootstrap() {
  const app = await NestFactory.create(AppModule)
  // 全局校验只负责把 @Body({ schema }) 挂上的 Zod schema 跑一遍；
  // 没有 schema 的参数（如 @Session 注入对象）不受影响。
  app.useGlobalPipes(new StandardSchemaValidationPipe())
  // 渲染进程与 BFF 跨源：开发态 localhost:3000，打包态 app://bundle。
  app.enableCors(corsOptions)
  // 文档由同一套 Zod schema 生成：/docs 是 UI，/docs-json 是 OpenAPI 3.0。
  const document = SwaggerModule.createDocument(app, openApiConfig)
  SwaggerModule.setup(API_DOCS_PATH, app, document, { jsonDocumentUrl: "docs-json" })
  // 端口从容器取同一份配置，避免 main 与模块各自解析环境变量。
  const config = app.get<BffEnv>(BFF_CONFIG)
  // 只绑回环：BFF 是桌面端私有进程，不能让局域网里的其他机器访问认证与文档。
  await app.listen(config.BFF_PORT, "127.0.0.1")
}
await bootstrap()
