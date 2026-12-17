/** 会话与认证服务共用的时钟 token；测试通过覆盖它固定时间。 */
export const SESSION_CLOCK = Symbol("SESSION_CLOCK")

export type SessionClock = () => number
