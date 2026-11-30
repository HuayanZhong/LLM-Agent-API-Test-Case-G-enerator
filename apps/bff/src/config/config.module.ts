import { Global, Module } from "@nestjs/common"
import { BFF_CONFIG, loadConfig } from "./config.ts"

/**
 * 配置全局可用：业务模块直接注入 BFF_CONFIG，不必逐个 import 本模块。
 * 只在这里调用一次 loadConfig，保证进程内只有一份解析结果。
 */
@Global()
@Module({
  providers: [{ provide: BFF_CONFIG, useFactory: () => loadConfig() }],
  exports: [BFF_CONFIG],
})
export class ConfigModule {}
