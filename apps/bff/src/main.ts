import { NestFactory } from "@nestjs/core"
import { AppModule } from "./app.module.ts"
import { configureHttpApplication } from "./bootstrap.ts"
import { BFF_CONFIG, type BffEnv } from "./config/config.ts"

async function bootstrap() {
  const app = await NestFactory.create(AppModule)
  configureHttpApplication(app)
  // 端口从容器取同一份配置，避免 main 与模块各自解析环境变量。
  const config = app.get<BffEnv>(BFF_CONFIG)
  // 只绑回环：BFF 是桌面端私有进程，不能让局域网里的其他机器访问认证与文档。
  await app.listen(config.BFF_PORT, "127.0.0.1")
}
await bootstrap()
