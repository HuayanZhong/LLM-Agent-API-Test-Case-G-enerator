import { REMEMBERED_EMAIL_KEY } from "./auth-constants"

/** 登录页与重复注册提示共用同一邮箱记忆键；只保存邮箱，不接触密码。 */
export function saveRememberedEmail(email: string) {
  window.localStorage.setItem(REMEMBERED_EMAIL_KEY, email.trim())
}
