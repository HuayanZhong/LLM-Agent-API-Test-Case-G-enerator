import { Controller, Get } from "@nestjs/common"
import { ApiOkResponse, ApiOperation, ApiTags } from "@nestjs/swagger"
import type { HealthResponse } from "@workspace/types"
import { healthResponseSchema } from "./schemas/health.schema.ts"

@ApiTags("health")
@Controller()
export class HealthController {
  @Get("health")
  @ApiOperation({
    operationId: "bffHealth",
    summary: "健康检查",
    description: "BFF 进程存活即返回 ok。",
  })
  @ApiOkResponse({ description: "服务正常", standardSchema: healthResponseSchema })
  health(): HealthResponse {
    return { status: "ok", service: "bff" }
  }
}
