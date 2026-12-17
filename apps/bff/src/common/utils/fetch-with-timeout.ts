/** 上游 fetch 超时包装：auth-js 不传超时，卡住时转成可重试错误。 */
export function fetchWithTimeout(timeoutMs: number, fetchImpl: typeof fetch = fetch): typeof fetch {
  return (input, init) => {
    const timeout = AbortSignal.timeout(timeoutMs)
    // 调用方自带 signal 时与超时信号合并，取消与超时上限同时生效。
    const signal = init?.signal ? AbortSignal.any([init.signal, timeout]) : timeout
    return fetchImpl(input, { ...init, signal })
  }
}
