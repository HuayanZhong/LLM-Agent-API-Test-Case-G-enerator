import { SetMetadata } from "@nestjs/common"

export const PUBLIC_ROUTE = Symbol("publicRoute")

/** 声明可匿名访问的 HTTP 路由，未声明的路由交给会话守卫校验。 */
export function PublicRoute() {
  return SetMetadata(PUBLIC_ROUTE, true)
}
