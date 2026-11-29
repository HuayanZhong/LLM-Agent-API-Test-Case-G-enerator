import { NestFactory } from "@nestjs/core"
import { AppModule } from "./app.module.js"
import { BFF_CONFIG, type BffEnv } from "./config/config.js"

async function bootstrap() {
  const app = await NestFactory.create(AppModule)
  // 端口从容器取同一份配置，避免 main 与模块各自解析环境变量。
  const config = app.get<BffEnv>(BFF_CONFIG)
  await app.listen(config.BFF_PORT)
}
await bootstrap()
