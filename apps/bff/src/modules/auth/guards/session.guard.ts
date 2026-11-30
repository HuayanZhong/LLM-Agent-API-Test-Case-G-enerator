import { createParamDecorator, Injectable, UnauthorizedException } from "@nestjs/common"
import type { CanActivate, ExecutionContext } from "@nestjs/common"
import { SESSION_HEADER } from "../../../config/http.ts"
import { SessionStore } from "../infrastructure/session-store.ts"
import type { RequestSession } from "../../../types/auth.types.ts"

/** 缺失、未知与过期共用同一句文案，避免把“这个 id 是否存在过”透给调用方。 */
const SESSION_INVALID_MESSAGE = "会话已失效"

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
  constructor(private readonly sessions: SessionStore) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<HttpRequestLike>()
    const sessionId = readSessionId(request)
    if (!sessionId) {
      throw new UnauthorizedException(SESSION_INVALID_MESSAGE)
    }
    // get 同时处理空闲超时：过期会话在这里被淘汰，与未知 id 表现一致。
    const session = this.sessions.get(sessionId)
    if (!session) {
      throw new UnauthorizedException(SESSION_INVALID_MESSAGE)
    }
    request.session = { sessionId, session }
    return true
  }
}

/**
 * 只读取 guard 已经挂好的会话，不再查表；用于 protected handler 的参数注入。
 * 若 guard 漏挂（例如误删 @UseGuards），这里直接失败而不是把 undefined 传进业务。
 */
export function resolveRequestSession(context: ExecutionContext): RequestSession {
  const request = context.switchToHttp().getRequest<HttpRequestLike>()
  if (!request.session) {
    throw new UnauthorizedException(SESSION_INVALID_MESSAGE)
  }
  return request.session
}

export const Session = createParamDecorator(
  (_data: unknown, context: ExecutionContext): RequestSession => resolveRequestSession(context),
)
