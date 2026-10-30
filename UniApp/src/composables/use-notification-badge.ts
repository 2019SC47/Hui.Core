import { computed } from 'vue';
import { getUnreadCount } from '@/api/notification';
import { useAuthStore } from '@/stores/auth';
import { clearNotificationBadge, syncTabBarBadge, unreadCount } from '@/utils/notification-badge';

/**
 * 拉一次未读数并同步 tabBar 角标。
 * 独立导出是为了让 App.vue 这类非组件调用方也能刷新同一份状态。
 */
export async function refreshNotificationBadge(): Promise<void> {
  if (!useAuthStore().isLogin) {
    clearNotificationBadge();
    return;
  }

  try {
    const count = await getUnreadCount();
    unreadCount.value = count;
    syncTabBarBadge(count);
  } catch {
    /* 请求层已经提示过，这里保留上一次结果，不把已有角标清空 */
  }
}

/** 通知未读状态：页面头部概览和 tabBar 角标共用。 */
export function useNotificationBadge() {
  /** null 表示还没成功拿到未读数，此时页面不显示「N 条未读」。 */
  const unreadKnown = computed(() => unreadCount.value !== null);

  return { unreadCount, unreadKnown, refreshBadge: refreshNotificationBadge };
}
