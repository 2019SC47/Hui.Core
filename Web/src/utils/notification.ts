/**
 * Web 端通知跳转路由解析器 (对齐 AT11 通知与落点规范)
 * 互联网通知只落到 Web 支持的消费对象；
 * 生产管理业务（如 OA、Workflow、ERP）及未登记类型返回 null，由调用方降级提示并仅标记已读。
 */

export function resolveNotificationRoute(
  bizType?: string | null,
  bizId?: string | null
): string | null {
  if (!bizType || !bizId) {
    return null;
  }

  const bt = bizType.trim().toLowerCase();
  const idStr = bizId.trim();
  if (!bt || !idStr) {
    return null;
  }

  const id = encodeURIComponent(idStr);

  switch (bt) {
    case 'blog':
      return `/blog/${id}`;
    case 'forum':
    case 'topic':
    case 'forum-topic':
      return `/forum/topic/${id}`;
    case 'video':
      return `/video/${id}`;
    case 'space-post':
    case 'feed':
    case 'post':
      return '/dynamic';
    case 'space':
    case 'user':
      return `/space/${id}`;
    case 'friend-request':
      // 好友页默认停在「好友」页签，申请通知要直接落到「收到的请求」
      return '/friends?tab=received';
    case 'literature':
    case 'novel':
    case 'book':
      return `/literature/works/${id}`;
    case 'creative-asset':
    case 'asset':
      return `/creative-assets/${id}`;
    case 'game-mod':
    case 'mod':
      return `/mods/${id}`;
    case 'feedback':
    case 'feedback-feature':
      return `/feedback/${id}`;
    case 'feedback-board':
      return `/feedback/board/${id}`;
    default:
      // 未知或非互联网端业务对象（如生产端的 oa.leave, workflow.task 等），不跳转
      return null;
  }
}
