import { useAuthStore } from '@/stores/auth';
import { gotoLogin } from '@/utils/navigate';

/** 需要登录的操作统一入口：未登录则跳登录页并带回当前地址，返回 false 让调用方中断。 */
export function requireLogin(): boolean {
  if (useAuthStore().isLogin) {
    return true;
  }

  gotoLogin();
  return false;
}

/** 当前登录用户 Id，未登录为空串。 */
export function currentUserId(): string {
  return useAuthStore().userId;
}
