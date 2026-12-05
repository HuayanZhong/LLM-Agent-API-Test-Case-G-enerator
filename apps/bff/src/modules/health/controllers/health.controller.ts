import { Controller, Get } from "@nestjs/common"
import { ApiInternalServerErrorResponse, ApiOperation, ApiTags } from "@nestjs/swagger"
import type { HealthResponse } from "@workspace/types"
import { ApiJsonResponse } from "../../../common/decorators/api-json-response.decorator.ts"
import { httpErrorSchema } from "../../../common/exceptions/public-http-error.exception.ts"
import { PublicRoute } from "../../../common/decorators/public-route.decorator.ts"
import { healthResponseSchema } from "../dtos/health.schema.ts"

@ApiTags("health")
@Controller()
export class HealthController {
  @Get("health")
  @PublicRoute()
  @ApiOperation({
    operationId: "bffHealth",
    summary: "健康检查",
    description: "BFF 进程存活即返回 ok。",
  })
  @ApiJsonResponse("服务正常", healthResponseSchema)
  @ApiInternalServerErrorResponse({ description: "服务错误", standardSchema: httpErrorSchema })
  health(): HealthResponse {
    return { status: "ok", service: "bff" }
  }
}
