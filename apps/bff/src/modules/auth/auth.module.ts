import { Module } from "@nestjs/common"
import { ConfigModule } from "../../config/config.module.js"
import { BFF_CONFIG, type BffEnv } from "../../config/config.js"
import { AuthService } from "./auth.service.js"
import { SessionStore } from "./session-store.js"
import { createSupabaseClient, SUPABASE_CLIENT } from "./supabase-client.js"

@Module({
  imports: [ConfigModule],
  providers: [
    {
      provide: SUPABASE_CLIENT,
      useFactory: (config: BffEnv) => createSupabaseClient(config),
      inject: [BFF_CONFIG],
    },
    SessionStore,
    AuthService,
  ],
  exports: [AuthService, SessionStore, SUPABASE_CLIENT],
})
export class AuthModule {}
