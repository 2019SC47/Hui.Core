/**
 * 换号必须清掉的本地用户数据。
 * 主题、字号这类设备偏好不在此列：它们属于这台机器，不属于某个账号。
 */

/** 顶部搜索历史，写入方见 AppHeader.vue */
export const SEARCH_HISTORY_KEY = 'aster:search-history';

const USER_SCOPED_KEYS = [SEARCH_HISTORY_KEY];

export function clearUserCache(): void {
  USER_SCOPED_KEYS.forEach((key) => localStorage.removeItem(key));
}
