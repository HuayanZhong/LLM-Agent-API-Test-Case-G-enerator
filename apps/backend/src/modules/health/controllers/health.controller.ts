import { Controller, Get } from "@nestjs/common"
import { ApiOkResponse, ApiOperation, ApiTags } from "@nestjs/swagger"
import type { HealthResponse } from "@workspace/types"
import { healthResponseSchema } from "../dtos/health.schema.js"

@ApiTags("health")
@Controller()
export class HealthController {
  @Get("health")
  @ApiOperation({
    operationId: "backendHealth",
    summary: "健康检查",
    description: "backend 进程存活即返回 ok。",
  })
  @ApiOkResponse({ description: "服务正常", schema: healthResponseSchema })
  health(): HealthResponse {
    return { status: "ok", service: "backend" }
  }
}
