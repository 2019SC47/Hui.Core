import type { RouteLocationRaw } from 'vue-router';

/** 没有对应桌面页时的退路文案。调用方先标记已读，再提示。 */
export const DESKTOP_NOTIFICATION_FALLBACK = '该业务暂无桌面端详情，已标记为已读';

/**
 * 按 Core NotificationBizTypes 落到 Electron 已有页面。
 * 生产管理对象和没有用户主页的类型返回 null，不造路由。
 */
export function notificationRoute(
  bizType?: string | null,
  bizId?: string | null,
): RouteLocationRaw | null {
  const type = bizType?.trim().toLowerCase() ?? '';
  const id = bizId?.trim() ?? '';
  if (!type) {
    return null;
  }

  switch (type) {
    case 'blog':
      return id ? { name: 'blog-detail', params: { id } } : null;
    case 'forum-topic':
    case 'forum':
    case 'topic':
      return id ? { name: 'forum-topic', params: { id } } : null;
    case 'video':
      return id ? { name: 'video-detail', params: { id } } : null;
    case 'space-post':
    case 'feed':
    case 'post':
      return id ? { name: 'dynamic' } : null;
    case 'friend-request':
      return id ? { name: 'contacts', query: { tab: 'requests' } } : null;
    case 'chat':
      return { name: 'messages' };
    default:
      return null;
  }
}
