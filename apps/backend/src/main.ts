import { ConsoleLogger } from "@nestjs/common"
import { NestFactory } from "@nestjs/core"
import { AppModule } from "./app.module.js"
import { configureBackendApplication } from "./bootstrap.js"
import { loadConfig } from "./config/config.js"

async function bootstrap() {
  const config = loadConfig()
  const app = await NestFactory.create(AppModule, {
    // 终端交互保留 Nest 彩色文本；重定向到管道或日志采集时改输出 JSON 行。
    logger: new ConsoleLogger({
      json: !process.stdout.isTTY || !process.stderr.isTTY,
      logLevels: ["log", "warn", "error", "fatal"],
      redact: ["password", "authorization", "x-session-id", "apikey"],
    }),
  })
  configureBackendApplication(app, config.BACKEND_PORT)
  // 收到终止信号时排空在途请求并执行关闭生命周期。
  app.enableShutdownHooks()
  // 与 BFF 一致只绑回环：内部服务不对局域网暴露 /docs 与后续业务路由。
  await app.listen(config.BACKEND_PORT, "127.0.0.1")
}
await bootstrap()
