import { ConsoleLogger } from "@nestjs/common"
import { NestFactory } from "@nestjs/core"
import { AppModule } from "./app.module.ts"
import { configureHttpApplication } from "./bootstrap.ts"
import { BFF_CONFIG, type BffEnv } from "./config/config.ts"

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    // 终端交互保留 Nest 彩色文本；重定向到管道或日志采集时改输出 JSON 行。
    logger: new ConsoleLogger({
      json: !process.stdout.isTTY || !process.stderr.isTTY,
      logLevels: ["log", "warn", "error", "fatal"],
      redact: ["password", "authorization", "x-session-id", "apikey"],
    }),
  })
  configureHttpApplication(app)
  // 收到终止信号时排空在途请求并执行关闭生命周期。
  app.enableShutdownHooks()
  // 端口从容器取同一份配置，避免 main 与模块各自解析环境变量。
  const config = app.get<BffEnv>(BFF_CONFIG)
  // 只绑回环：BFF 是桌面端私有进程，不能让局域网里的其他机器访问认证与文档。
  await app.listen(config.BFF_PORT, "127.0.0.1")
}
await bootstrap()
