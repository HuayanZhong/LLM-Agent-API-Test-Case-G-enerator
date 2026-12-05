import { Module } from "@nestjs/common"
import { ConfigModule } from "../../config/config.module.ts"
import { BFF_CONFIG, type BffEnv } from "../../config/config.ts"
import { AuthController } from "./controllers/auth.controller.ts"
import { AuthService } from "./services/auth.service.ts"
import { SessionService } from "./services/session.service.ts"
import { SessionStore } from "./providers/session.store.ts"
import {
  createSupabaseClient,
  SUPABASE_CLIENT_FACTORY,
} from "./providers/supabase-client.factory.ts"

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
    AuthService,
    SessionService,
  ],
  exports: [SessionStore],
})
export class AuthModule {}
