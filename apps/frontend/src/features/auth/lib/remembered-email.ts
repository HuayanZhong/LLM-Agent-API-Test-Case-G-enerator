/** 只保存邮箱，不保存密码；键名带命名空间，避免与其他本地数据冲突。 */
export const REMEMBERED_EMAIL_KEY = "interface-test-agent:last-email"

/** 读取记住的邮箱；没有保存过时返回空串，与未记住时的初始值保持一致。 */
export function readRememberedEmail() {
  return window.localStorage.getItem(REMEMBERED_EMAIL_KEY) ?? ""
}

/** 登录页与重复注册提示共用；只保存去掉首尾空格的邮箱，不接触密码。 */
export function saveRememberedEmail(email: string) {
  window.localStorage.setItem(REMEMBERED_EMAIL_KEY, email.trim())
}

/** 只删除本功能的键，不清空其他本地数据。 */
export function clearRememberedEmail() {
  window.localStorage.removeItem(REMEMBERED_EMAIL_KEY)
}
