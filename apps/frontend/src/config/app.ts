import packageJson from "../../package.json"

/** 构建期版本号；界面与诊断信息共用，避免组件直接 import 包根 JSON。 */
export const APP_VERSION = packageJson.version
