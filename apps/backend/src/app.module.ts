import { Module } from "@nestjs/common"
import { APP_FILTER } from "@nestjs/core"
import { BackendHttpExceptionFilter } from "./common/filters/backend-http-exception.filter.js"
import { GenerationModule } from "./modules/generation/generation.module.js"
import { HealthModule } from "./modules/health/health.module.js"

@Module({
  imports: [HealthModule, GenerationModule],
  providers: [{ provide: APP_FILTER, useClass: BackendHttpExceptionFilter }],
})
export class AppModule {}
