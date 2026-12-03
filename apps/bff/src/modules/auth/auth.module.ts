import { Module } from "@nestjs/common"
import { ConfigModule } from "../../config/config.module.ts"
import { BFF_CONFIG, type BffEnv } from "../../config/config.ts"
import { AuthController } from "./auth.controller.ts"
import { AuthService } from "./auth.service.ts"
import { SessionGuard } from "./guards/session.guard.ts"
import { SessionStore } from "./infrastructure/session-store.ts"
import { createSupabaseClient, SUPABASE_CLIENT_FACTORY } from "./infrastructure/supabase-client.ts"

@Module({
  imports: [ConfigModule],
  controllers: [AuthController],
  providers: [
    {
      provide: SUPABASE_CLIENT_FACTORY,
      useFactory: (config: BffEnv) => () => createSupabaseClient(config),
      inject: [BFF_CONFIG],
    },
    SessionStore,
    SessionGuard,
    AuthService,
  ],
  exports: [AuthService, SessionStore],
})
export class AuthModule {}
