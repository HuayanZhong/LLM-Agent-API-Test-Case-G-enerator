import { createBrowserRequestClient } from "@workspace/request"

import { BFF_URL } from "@/config/env"

// BFF 请求共用一个实例；ky 实例本身无状态，可安全复用。
// 缓存与重试策略由各 feature 通过 extend 叠加，避免把认证策略套给业务请求。
export const bffClient = createBrowserRequestClient({ baseURL: BFF_URL })
