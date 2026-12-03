import {
  applyDecorators,
  BadRequestException,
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
import { isAuthApiError } from "@supabase/supabase-js"
import { z } from "zod"
import type { AuthSession } from "@workspace/types"
import { SESSION_HEADER } from "../../config/http.ts"
import { toHttpException, toSignupSendException } from "./auth-error.mapper.ts"
import { authSessionSchema } from "./schemas/auth-session.schema.ts"
import { errorResponseSchema, signupErrorResponseSchema } from "./schemas/error-response.schema.ts"
import { loginBodySchema, type LoginBody } from "./schemas/login.schema.ts"
import { AuthService } from "./auth.service.ts"
import { Session, SessionGuard } from "./guards/session.guard.ts"
import { REFRESH_SKEW_MS, SessionStore } from "./infrastructure/session-store.ts"
import type { AuthTokens, RequestSession, StoredSession } from "../../types/auth.types.ts"

const signupEmailSchema = loginBodySchema.pick({ email: true })
const signupCodeSchema = signupEmailSchema.extend({ code: z.string().regex(/^\d{8}$/) })

const SESSION_EXPIRED_MESSAGE = "会话已失效"

/** 为三条注册路由声明一致的可操作错误与上游故障。 */
function ApiSignupErrors(badRequest: string) {
  return applyDecorators(
    ApiBadRequestResponse({ description: badRequest, standardSchema: signupErrorResponseSchema }),
    ApiUnauthorizedResponse({ description: "认证凭证不可用", standardSchema: errorResponseSchema }),
    ApiForbiddenResponse({
      description: "注册、发信或账号受限",
      standardSchema: signupErrorResponseSchema,
    }),
    ApiTooManyRequestsResponse({
      description: "触发 Supabase 限流",
      standardSchema: errorResponseSchema,
    }),
    ApiBadGatewayResponse({ description: "认证服务返回异常", standardSchema: errorResponseSchema }),
    ApiServiceUnavailableResponse({
      description: "认证服务不可达",
      standardSchema: errorResponseSchema,
    }),
  )
}

@ApiTags("auth")
@Controller("auth")
export class AuthController {
  private readonly logger = new Logger(AuthController.name)
  private readonly refreshes = new Map<string, Promise<void>>()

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

  /** 接受注册请求，响应中不包含账号状态或上游凭证。 */
  @Post("register")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ operationId: "bffRegister", summary: "申请注册验证码" })
  @ApiNoContentResponse({ description: "已受理注册请求" })
  @ApiSignupErrors("请求体不合法，或邮箱与密码不满足注册要求")
  async register(@Body({ schema: loginBodySchema }) body: LoginBody): Promise<void> {
    try {
      await this.auth.register(body.email, body.password)
    } catch (error) {
      // 与 Supabase 的模糊成功响应一致，避免通过注册请求探测已有账号。
      if (
        isAuthApiError(error) &&
        ["user_already_exists", "email_exists"].includes(error.code ?? "")
      )
        return
      throw toSignupSendException(error)
    }
  }

  /** 仅重发注册验证码，上游负责频率限制。 */
  @Post("register/resend")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ operationId: "bffResendSignupCode", summary: "重发注册验证码" })
  @ApiNoContentResponse({ description: "已受理重发请求" })
  @ApiSignupErrors("请求体不合法，或邮箱地址无效")
  async resendSignupCode(
    @Body({ schema: signupEmailSchema }) body: z.infer<typeof signupEmailSchema>,
  ): Promise<void> {
    try {
      await this.auth.resendSignupCode(body.email)
    } catch (error) {
      // 对不存在或已确认的账号保持相同的公开响应。
      if (
        isAuthApiError(error) &&
        ["user_not_found", "email_already_confirmed"].includes(error.code ?? "")
      )
        return
      throw toSignupSendException(error)
    }
  }

  /** 确认注册邮箱并建立 BFF 会话，只返回不透明 ID 和用户公开信息。 */
  @Post("register/verify")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ operationId: "bffVerifySignupCode", summary: "验证注册验证码并登录" })
  @ApiOkResponse({ description: "邮箱验证成功并建立会话", standardSchema: authSessionSchema })
  @ApiSignupErrors("请求体不合法，或验证码无效或已过期")
  async verifySignupCode(
    @Body({ schema: signupCodeSchema }) body: z.infer<typeof signupCodeSchema>,
  ): Promise<AuthSession> {
    let tokens: AuthTokens
    try {
      tokens = await this.auth.verifySignupCode(body.email, body.code)
    } catch (error) {
      if (
        isAuthApiError(error) &&
        ["otp_expired", "access_denied", "user_not_found", "invalid_credentials"].includes(
          error.code ?? "",
        )
      ) {
        throw new BadRequestException("验证码无效或已过期")
      }
      throw toHttpException(error)
    }
    // 与密码登录遵循同一会话契约，上游凭证只存于 BFF。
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
      await this.refreshOnce(sessionId, session)
      // 续期等待期间可能已退出，迟到的查询不得继续报告有效会话。
      if (!this.sessions.get(sessionId)) throw new UnauthorizedException(SESSION_EXPIRED_MESSAGE)
    }
    return { sessionId, user: session.user }
  }

  /** 合并同一会话的并发续期，避免重复使用正在轮换的 refresh token。 */
  private refreshOnce(sessionId: string, session: StoredSession): Promise<void> {
    const pending = this.refreshes.get(sessionId)
    if (pending) return pending

    const refresh = this.refresh(sessionId, session).finally(() => this.refreshes.delete(sessionId))
    this.refreshes.set(sessionId, refresh)
    return refresh
  }

  /**
   * 规格要求“续期失败即 401”，因此这里不区分上游是网络错误还是 refresh token 失效：
   * 会话已被删除，继续用旧 id 也没有意义，统一让渲染进程重新登录。
   */
  private async refresh(sessionId: string, session: StoredSession): Promise<void> {
    try {
      const tokens = await this.auth.refresh(session.refreshToken)
      // 上游返回错误身份或会话等待期间被删除时，禁止写回任何新凭证。
      if (tokens.user.id === session.user.id && this.sessions.update(sessionId, tokens)) return
    } catch {
      // 与失效凭证共用下方的回收路径，避免残留无法续期的会话。
    }
    this.sessions.remove(sessionId)
    throw new UnauthorizedException(SESSION_EXPIRED_MESSAGE)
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
