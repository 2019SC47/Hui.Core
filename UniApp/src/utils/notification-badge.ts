import { ref } from 'vue';

/** tabBar 顺序是 首页 / 论坛 / 动态 / 消息 / 我的，未读提醒只打在「我的」这一项。 */
export const MINE_TAB_INDEX = 4;

/** tabBar 角标文字最长 4 个字符，再多也只能归到 99+。 */
const BADGE_MAX = 99;

/**
 * 未读数放在模块级：App 回到前台、页面标记单条已读、清空全部未读刷的是同一个来源，
 * 每个调用方各建一份会出现页面数字和 tabBar 角标互相对不上。
 * 放在 utils 而不是 composable，是为了让请求层的会话失效结算也能清它，避免循环依赖。
 */
export const unreadCount = ref<number | null>(null);

/**
 * tabBar 还没渲染时（冷启动直接进入非 tabBar 页）set / remove 都会失败。
 * 角标只是提醒，下一次进入 tabBar 页会重新同步，这里不把失败抛给业务。
 */
function ignoreTabBar(): void {
  /* 有意忽略 */
}

export function syncTabBarBadge(count: number | null): void {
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

/** 登出、注销、会话失效时调用：清掉模块级读数与 tabBar 角标，不让下一个账号看到上一个账号的未读。 */
export function clearNotificationBadge(): void {
  unreadCount.value = null;
  syncTabBarBadge(null);
}
