import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Logger,
  Post,
  UnauthorizedException,
  UseGuards,
} from "@nestjs/common"
import {
  ApiBadGatewayResponse,
  ApiBadRequestResponse,
  ApiForbiddenResponse,
  ApiHeader,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiSecurity,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger"
import type { AuthSession } from "@workspace/types"
import { SESSION_HEADER } from "../../config/http.ts"
import { toHttpException } from "./auth-error.mapper.ts"
import { authSessionSchema } from "./schemas/auth-session.schema.ts"
import { errorResponseSchema } from "./schemas/error-response.schema.ts"
import { loginBodySchema, type LoginBody } from "./schemas/login.schema.ts"
import { AuthService } from "./auth.service.ts"
import { Session, SessionGuard } from "./guards/session.guard.ts"
import { REFRESH_SKEW_MS, SessionStore } from "./infrastructure/session-store.ts"
import type { AuthTokens, RequestSession, StoredSession } from "../../types/auth.types.ts"

const SESSION_EXPIRED_MESSAGE = "会话已失效"

@ApiTags("auth")
@Controller("auth")
export class AuthController {
  private readonly logger = new Logger(AuthController.name)

  constructor(
    private readonly auth: AuthService,
    private readonly sessions: SessionStore,
  ) {}

  @Post("login")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    operationId: "bffLogin",
    summary: "邮箱密码登录",
    description: "成功后返回不透明会话 id 与用户公开信息；Supabase token 不会出现在响应里。",
  })
  @ApiOkResponse({ description: "登录成功", standardSchema: authSessionSchema })
  @ApiBadRequestResponse({
    description: "请求体不合法（邮箱格式或密码长度）",
    standardSchema: errorResponseSchema,
  })
  @ApiUnauthorizedResponse({
    description: "邮箱或密码错误",
    standardSchema: errorResponseSchema,
  })
  @ApiForbiddenResponse({
    description: "邮箱尚未验证或账号不可用",
    standardSchema: errorResponseSchema,
  })
  @ApiTooManyRequestsResponse({
    description: "触发 Supabase 限流",
    standardSchema: errorResponseSchema,
  })
  @ApiServiceUnavailableResponse({
    description: "认证服务不可达或超时",
    standardSchema: errorResponseSchema,
  })
  @ApiBadGatewayResponse({
    description: "认证服务返回未映射的错误",
    standardSchema: errorResponseSchema,
  })
  async login(@Body({ schema: loginBodySchema }) body: LoginBody): Promise<AuthSession> {
    let tokens: AuthTokens
    try {
      tokens = await this.auth.signIn(body.email, body.password)
    } catch (error) {
      throw toHttpException(error)
    }
    // token 落进 SessionStore，响应只回不透明会话 id。
    const sessionId = this.sessions.create(tokens)
    return { sessionId, user: tokens.user }
  }

  @Get("session")
  @UseGuards(SessionGuard)
  @ApiOperation({
    operationId: "bffGetSession",
    summary: "查询当前会话",
    description: "剩余有效期不足 60 秒时先刷新 Supabase 会话；刷新失败即删除会话并返回 401。",
  })
  @ApiSecurity("session-id")
  @ApiOkResponse({ description: "有效会话", standardSchema: authSessionSchema })
  @ApiUnauthorizedResponse({
    description: "会话缺失、过期，或续期失败",
    standardSchema: errorResponseSchema,
  })
  async currentSession(@Session() context: RequestSession): Promise<AuthSession> {
    const { sessionId, session } = context
    if (session.expiresAt - Date.now() <= REFRESH_SKEW_MS) {
      await this.refresh(sessionId, session)
    }
    return { sessionId, user: session.user }
  }

  /**
   * 规格要求“续期失败即 401”，因此这里不区分上游是网络错误还是 refresh token 失效：
   * 会话已被删除，继续用旧 id 也没有意义，统一让渲染进程重新登录。
   */
  private async refresh(sessionId: string, session: StoredSession): Promise<void> {
    try {
      const tokens = await this.auth.refresh(session.refreshToken)
      this.sessions.update(sessionId, tokens)
    } catch {
      this.sessions.remove(sessionId)
      throw new UnauthorizedException(SESSION_EXPIRED_MESSAGE)
    }
  }

  @Post("logout")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    operationId: "bffLogout",
    summary: "登出当前会话",
    description: "先删除本地会话，再尽力吊销 Supabase 会话；未知 id、重复登出与缺头都返回 204。",
  })
  @ApiHeader({
    name: SESSION_HEADER,
    required: false,
    description: "要登出的会话 id；缺失时视为无事可做，同样返回 204。",
  })
  @ApiNoContentResponse({ description: "本地会话已删除（或本来就不存在）" })
  async logout(@Headers(SESSION_HEADER) rawSessionId?: string | string[]): Promise<void> {
    // 登出不挂 guard：未知 id、重复登出与缺头都返回 204，符合幂等语义。
    const sessionId = Array.isArray(rawSessionId) ? rawSessionId[0] : rawSessionId
    if (!sessionId?.trim()) {
      return
    }
    const session = this.sessions.get(sessionId)
    if (!session) {
      return
    }
    // 先删本地：上游吊销失败时也不让会话复活。
    this.sessions.remove(sessionId)
    try {
      await this.auth.signOut(session.accessToken)
    } catch {
      this.logger.warn("登出时吊销上游会话失败，本地会话已删除")
    }
  }
}
