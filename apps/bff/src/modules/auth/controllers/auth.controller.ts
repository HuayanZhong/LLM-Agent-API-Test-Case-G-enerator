import {
  applyDecorators,
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
} from "@nestjs/common"
import {
  ApiBadGatewayResponse,
  ApiBadRequestResponse,
  ApiForbiddenResponse,
  ApiHeader,
  ApiInternalServerErrorResponse,
  ApiNoContentResponse,
  ApiOperation,
  ApiSecurity,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger"
import type { AuthSession } from "@workspace/types"
import { SESSION_HEADER } from "../../../config/headers.ts"
import { ApiJsonResponse } from "../../../common/decorators/api-json-response.decorator.ts"
import { PublicRoute } from "../../../common/decorators/public-route.decorator.ts"
import {
  httpErrorSchema,
  PublicHttpError,
} from "../../../common/exceptions/public-http-error.exception.ts"
import {
  isEnumerationSafeResendError,
  isEnumerationSafeSignupError,
  isOtpRejection,
  toHttpException,
  toSignupSendException,
} from "../mappers/auth-error.mapper.ts"
import { authSessionSchema } from "../dtos/auth-session.schema.ts"
import { loginBodySchema } from "../dtos/login.schema.ts"
import { signupCodeSchema, signupEmailSchema } from "../dtos/registration.schema.ts"
import { AuthService } from "../services/auth.service.ts"
import { SessionService } from "../services/session.service.ts"
import { Session } from "../guards/session.guard.ts"
import type {
  AuthTokens,
  LoginBody,
  RequestSession,
  SignupEmailBody,
  VerifySignupCodeBody,
} from "../types/auth.types.ts"

/** 为三条注册路由声明一致的可操作错误与上游故障。 */
function ApiSignupErrors(badRequest: string) {
  return applyDecorators(
    ApiBadRequestResponse({ description: badRequest, standardSchema: httpErrorSchema }),
    ApiUnauthorizedResponse({ description: "认证凭证不可用", standardSchema: httpErrorSchema }),
    ApiForbiddenResponse({
      description: "注册、发信或账号受限",
      standardSchema: httpErrorSchema,
    }),
    ApiTooManyRequestsResponse({
      description: "触发 Supabase 限流",
      standardSchema: httpErrorSchema,
    }),
    ApiBadGatewayResponse({ description: "认证服务返回异常", standardSchema: httpErrorSchema }),
    ApiServiceUnavailableResponse({
      description: "认证服务不可达",
      standardSchema: httpErrorSchema,
    }),
  )
}

@ApiTags("auth")
@ApiInternalServerErrorResponse({ description: "服务错误", standardSchema: httpErrorSchema })
@Controller("auth")
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly sessionService: SessionService,
  ) {}

  @Post("login")
  @PublicRoute()
  @ApiJsonResponse("登录成功", authSessionSchema)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    operationId: "bffLogin",
    summary: "邮箱密码登录",
    description: "成功后返回不透明会话 id 与用户公开信息；Supabase token 不会出现在响应里。",
  })
  @ApiBadRequestResponse({
    description: "请求体不合法（邮箱格式或密码长度）",
    standardSchema: httpErrorSchema,
  })
  @ApiUnauthorizedResponse({
    description: "邮箱或密码错误",
    standardSchema: httpErrorSchema,
  })
  @ApiForbiddenResponse({
    description: "邮箱尚未验证或账号不可用",
    standardSchema: httpErrorSchema,
  })
  @ApiTooManyRequestsResponse({
    description: "触发 Supabase 限流",
    standardSchema: httpErrorSchema,
  })
  @ApiServiceUnavailableResponse({
    description: "认证服务不可达或超时",
    standardSchema: httpErrorSchema,
  })
  @ApiBadGatewayResponse({
    description: "认证服务返回未映射的错误",
    standardSchema: httpErrorSchema,
  })
  async login(@Body({ schema: loginBodySchema }) body: LoginBody): Promise<AuthSession> {
    let tokens: AuthTokens
    try {
      tokens = await this.auth.signIn(body.email, body.password)
    } catch (error) {
      throw toHttpException(error)
    }
    return this.sessionService.createSession(tokens)
  }

  /** 接受注册请求，响应中不包含账号状态或上游凭证。 */
  @Post("register")
  @PublicRoute()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ operationId: "bffRegister", summary: "申请注册验证码" })
  @ApiNoContentResponse({ description: "已受理注册请求" })
  @ApiSignupErrors("请求体不合法，或邮箱与密码不满足注册要求")
  async register(@Body({ schema: loginBodySchema }) body: LoginBody): Promise<void> {
    try {
      await this.auth.register(body.email, body.password)
    } catch (error) {
      // 与 Supabase 的模糊成功响应一致，避免通过注册请求探测已有账号。
      if (isEnumerationSafeSignupError(error)) return
      throw toSignupSendException(error)
    }
  }

  /** 仅重发注册验证码，上游负责频率限制。 */
  @Post("register/resend")
  @PublicRoute()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ operationId: "bffResendSignupCode", summary: "重发注册验证码" })
  @ApiNoContentResponse({ description: "已受理重发请求" })
  @ApiSignupErrors("请求体不合法，或邮箱地址无效")
  async resendSignupCode(
    @Body({ schema: signupEmailSchema }) body: SignupEmailBody,
  ): Promise<void> {
    try {
      await this.auth.resendSignupCode(body.email)
    } catch (error) {
      // 对不存在或已确认的账号保持相同的公开响应。
      if (isEnumerationSafeResendError(error)) return
      throw toSignupSendException(error)
    }
  }

  /** 确认注册邮箱并建立 BFF 会话，只返回不透明 ID 和用户公开信息。 */
  @Post("register/verify")
  @PublicRoute()
  @ApiJsonResponse("邮箱验证成功并建立会话", authSessionSchema)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ operationId: "bffVerifySignupCode", summary: "验证注册验证码并登录" })
  @ApiSignupErrors("请求体不合法，或验证码无效或已过期")
  async verifySignupCode(
    @Body({ schema: signupCodeSchema }) body: VerifySignupCodeBody,
  ): Promise<AuthSession> {
    let tokens: AuthTokens
    try {
      tokens = await this.auth.verifySignupCode(body.email, body.code)
    } catch (error) {
      if (isOtpRejection(error)) {
        throw new PublicHttpError(HttpStatus.BAD_REQUEST, "invalid_code", "验证码无效或已过期")
      }
      throw toHttpException(error)
    }
    return this.sessionService.createSession(tokens)
  }

  @Get("session")
  @ApiOperation({
    operationId: "bffGetSession",
    summary: "查询当前会话",
    description: "剩余有效期不足 60 秒时先刷新 Supabase 会话；刷新失败即删除会话并返回 401。",
  })
  @ApiSecurity("session-id")
  @ApiJsonResponse("有效会话", authSessionSchema)
  @ApiUnauthorizedResponse({
    description: "会话缺失、过期，或续期失败",
    standardSchema: httpErrorSchema,
  })
  async currentSession(@Session() context: RequestSession): Promise<AuthSession> {
    return this.sessionService.getSession(context)
  }

  @Post("logout")
  @PublicRoute()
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
    // Node 对重复请求头会给数组；只把第一个值交给会话层。
    const sessionId = Array.isArray(rawSessionId) ? rawSessionId[0] : rawSessionId
    await this.sessionService.logout(sessionId)
  }
}
