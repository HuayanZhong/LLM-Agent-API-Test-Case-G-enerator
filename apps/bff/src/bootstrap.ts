import type { INestApplication } from "@nestjs/common"
import { StandardSchemaValidationPipe } from "@nestjs/common"
import { SwaggerModule } from "@nestjs/swagger"
import { corsOptions } from "./config/cors.ts"
import { API_DOCS_PATH, createOpenApiDocument } from "./config/openapi.ts"
import { requestContext } from "./common/middleware/request-context.middleware.ts"
import { invalidInput } from "./common/exceptions/public-http-error.exception.ts"

/** 装配生产入口与 HTTP 集成测试共用的 HTTP 行为，监听地址由调用方决定。 */
export function configureHttpApplication(app: INestApplication): void {
  // 先建立请求上下文，预检和守卫拒绝都能记录访问日志。
  app.use(requestContext)
  app.enableCors(corsOptions)
  app.useGlobalPipes(new StandardSchemaValidationPipe({ exceptionFactory: invalidInput }))
  SwaggerModule.setup(API_DOCS_PATH, app, () => createOpenApiDocument(app), {
    jsonDocumentUrl: "docs-json",
  })
}
