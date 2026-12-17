import { vi, type Mock } from "vitest"

export type AuthStubFn = (input: unknown) => Promise<unknown>

export interface SupabaseAuthStub {
  signInWithPassword: Mock<AuthStubFn>
  signUp: Mock<AuthStubFn>
  resend: Mock<AuthStubFn>
  verifyOtp: Mock<AuthStubFn>
  refreshSession: Mock<AuthStubFn>
}

/** 假 Supabase auth 客户端：只模拟外部边界，真实 AuthService / mapper / SessionService 照常运行。 */
export function createSupabaseAuthStub(): SupabaseAuthStub {
  return {
    signInWithPassword: vi.fn<AuthStubFn>(),
    signUp: vi.fn<AuthStubFn>(),
    resend: vi.fn<AuthStubFn>(),
    verifyOtp: vi.fn<AuthStubFn>(),
    refreshSession: vi.fn<AuthStubFn>(),
  }
}
