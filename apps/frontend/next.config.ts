import { envUrlString, parseEnv, z } from "@workspace/config"
import type { NextConfig } from "next"

// Next 在求值本文件前加载 .env*；生产构建要求显式提供合法的 BFF 地址。
// 开发态缺省时由 src/config/index.ts 落到本地默认值，非法值在创建请求实例时抛错。
if (process.env.NODE_ENV === "production") {
  parseEnv(z.object({ NEXT_PUBLIC_BFF_URL: envUrlString() }), process.env, { label: "frontend" })
}

const nextConfig: NextConfig = {
  transpilePackages: ["@workspace/ui", "@workspace/i18n", "@workspace/request"],
  // 桌面端生产包由 Electron 托管静态文件；Next 服务端能力不在桌面形态内。
  output: "export",
  // 让每个路由输出 foo/index.html，Electron 的 app:// 解析与刷新行为可预测。
  trailingSlash: true,
  // 静态导出没有服务端图片优化器，提前禁用默认 loader，避免后续页面踩坑。
  images: { unoptimized: true },
}

export default nextConfig
