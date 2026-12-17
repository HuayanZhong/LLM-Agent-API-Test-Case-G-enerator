import { Module, StandardSchemaSerializerInterceptor } from "@nestjs/common"
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from "@nestjs/core"
import { ConfigModule } from "./config/config.module.ts"
import { HttpExceptionFilter } from "./common/filters/http-exception.filter.ts"
import { AuthModule } from "./modules/auth/auth.module.ts"
import { SessionGuard } from "./modules/auth/guards/session.guard.ts"
import { HealthModule } from "./modules/health/health.module.ts"

@Module({
  imports: [ConfigModule, HealthModule, AuthModule],
  providers: [
    // SessionGuard 自己作为 provider 暴露，测试可用 overrideProvider 替换；APP_GUARD 只指向它。
    SessionGuard,
    // 默认鉴权属于应用策略：放在组合根，避免某个功能模块决定全局行为。
    { provide: APP_GUARD, useExisting: SessionGuard },
    { provide: APP_FILTER, useClass: HttpExceptionFilter },
    { provide: APP_INTERCEPTOR, useClass: StandardSchemaSerializerInterceptor },
  ],
})
export class AppModule {}
