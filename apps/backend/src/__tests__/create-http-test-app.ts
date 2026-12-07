import type { INestApplication, Type } from "@nestjs/common"
import { Test } from "@nestjs/testing"
import { AppModule } from "../app.module.js"
import { configureBackendApplication } from "../bootstrap.js"

/** 用生产装配启动临时应用；HTTP 测试不得绕过 configureBackendApplication。 */
export async function createHttpTestApp(
  controllers: Type[] = [],
  backendPort = 5000,
): Promise<{ app: INestApplication; baseUrl: string }> {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
    ...(controllers.length > 0 ? { controllers } : {}),
  }).compile()
  // logger: false 只关闭 Nest 默认输出；Logger.prototype 仍可被测试 spy。
  const app = moduleRef.createNestApplication({ logger: false })
  configureBackendApplication(app, backendPort)
  await app.listen(0)
  return { app, baseUrl: await app.getUrl() }
}
