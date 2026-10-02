import { computed, ref } from 'vue';
import { getUnreadCount } from '@/api/notification';
import { useAuthStore } from '@/stores/auth';

/** tabBar 顺序是 首页 / 论坛 / 动态 / 消息 / 我的，未读提醒只打在「我的」这一项。 */
const MINE_TAB_INDEX = 4;

/** tabBar 角标文字最长 4 个字符，再多也只能归到 99+。 */
const BADGE_MAX = 99;

/**
 * 未读数放在模块级：App 回到前台、页面标记单条已读、清空全部未读刷的是同一个来源，
 * 每个调用方各建一份会出现页面数字和 tabBar 角标互相对不上。
 */
const unreadCount = ref<number | null>(null);

/**
 * tabBar 还没渲染时（冷启动直接进入非 tabBar 页）set / remove 都会失败。
 * 角标只是提醒，下一次进入 tabBar 页会重新同步，这里不把失败抛给业务。
 */
function ignoreTabBar(): void {
  /* 有意忽略 */
}

function syncTabBarBadge(count: number | null): void {
  if (!count) {
    uni.removeTabBarBadge({ index: MINE_TAB_INDEX, fail: ignoreTabBar });
    return;
  }

  uni.setTabBarBadge({
    index: MINE_TAB_INDEX,
    text: count > BADGE_MAX ? `${BADGE_MAX}+` : String(count),
    fail: ignoreTabBar,
  });
}

/**
 * 拉一次未读数并同步 tabBar 角标。
 * 独立导出是为了让 App.vue 这类非组件调用方也能刷新同一份状态。
 */
export async function refreshNotificationBadge(): Promise<void> {
  if (!useAuthStore().isLogin) {
    unreadCount.value = null;
    syncTabBarBadge(null);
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
