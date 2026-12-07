import type { INestApplication } from "@nestjs/common"
import { StandardSchemaValidationPipe } from "@nestjs/common"
import { SwaggerModule } from "@nestjs/swagger"
import { invalidInput } from "./common/exceptions/backend-http-error.exception.js"
import { requestContext } from "./common/middleware/request-context.middleware.js"
import { API_DOCS_PATH, createOpenApiDocument } from "./config/openapi.js"

/** 装配生产入口与 HTTP 集成测试共用的 HTTP 行为，监听地址由调用方决定。 */
export function configureBackendApplication(app: INestApplication, backendPort = 5000): void {
  // 先建立请求上下文，后续错误响应和访问日志才能带同一请求 ID。
  app.use(requestContext)
  app.useGlobalPipes(new StandardSchemaValidationPipe({ exceptionFactory: invalidInput }))
  SwaggerModule.setup(API_DOCS_PATH, app, () => createOpenApiDocument(app, backendPort), {
    jsonDocumentUrl: "docs-json",
  })
}
