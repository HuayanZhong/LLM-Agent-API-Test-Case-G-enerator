import { NestFactory } from "@nestjs/core"
import { AppModule } from "./app.module.js"
import { configureBackendApplication } from "./bootstrap.js"
import { loadConfig } from "./config/config.js"

async function bootstrap() {
  const config = loadConfig()
  const app = await NestFactory.create(AppModule)
  configureBackendApplication(app, config.BACKEND_PORT)
  await app.listen(config.BACKEND_PORT)
}
await bootstrap()
