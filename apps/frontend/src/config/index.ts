import packageJson from "../../package.json"

// NEXT_PUBLIC_* 必须在前端源码里以字面量出现，Next 才会在构建时内联。
export const BFF_URL = process.env.NEXT_PUBLIC_BFF_URL ?? "http://127.0.0.1:4000"

/** 构建期版本号；界面与诊断信息共用，避免组件直接 import 包根 JSON。 */
export const APP_VERSION = packageJson.version
