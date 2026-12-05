import { createParamDecorator, Injectable } from "@nestjs/common"
import type { CanActivate, ExecutionContext } from "@nestjs/common"
import { Reflector } from "@nestjs/core"
import { SESSION_HEADER } from "../../../config/headers.ts"
import { PUBLIC_ROUTE } from "../../../common/decorators/public-route.decorator.ts"
import { invalidSession } from "../mappers/auth-error.mapper.ts"
import { SessionStore } from "../providers/session.store.ts"
import type { RequestSession } from "../types/auth.types.ts"

interface HttpRequestLike {
  headers: Record<string, string | string[] | undefined>
  session?: RequestSession
}

function readSessionId(request: HttpRequestLike): string | undefined {
  const header = request.headers[SESSION_HEADER]
  // Node 对重复请求头会给数组；只认第一个值，其余忽略。
  const value = Array.isArray(header) ? header[0] : header
  return value?.trim() ? value : undefined
}

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    private readonly sessions: SessionStore,
    private readonly reflector: Reflector,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    if (
      this.reflector.getAllAndOverride<boolean>(PUBLIC_ROUTE, [
        context.getHandler(),
        context.getClass(),
      ])
    ) {
      return true
    }
    const request = context.switchToHttp().getRequest<HttpRequestLike>()
    const sessionId = readSessionId(request)
    if (!sessionId) {
      throw invalidSession()
    }
    // get 同时处理空闲超时：过期会话在这里被淘汰，与未知 id 表现一致。
    const session = this.sessions.get(sessionId)
    if (!session) {
      throw invalidSession()
    }
    request.session = { sessionId, session }
    return true
  }
}

/**
 * 只读取 guard 已经挂好的会话，不再查表；用于 protected handler 的参数注入。
 * 意外在公开路由中使用时直接拒绝，避免把未鉴权身份传进业务。
 */
export function resolveRequestSession(context: ExecutionContext): RequestSession {
  const request = context.switchToHttp().getRequest<HttpRequestLike>()
  if (!request.session) {
    throw invalidSession()
  }
  return request.session
}

export const Session = createParamDecorator(
  (_data: unknown, context: ExecutionContext): RequestSession => resolveRequestSession(context),
)
