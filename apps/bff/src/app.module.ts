import { Module } from "@nestjs/common"
import { ConfigModule } from "./config/config.module.ts"
import { AuthModule } from "./modules/auth/auth.module.ts"
import { HealthModule } from "./modules/health/health.module.ts"

@Module({
  imports: [ConfigModule, HealthModule, AuthModule],
})
export class AppModule {}
