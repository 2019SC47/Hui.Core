import { RECOMMEND_CONTENT_TYPE } from '@/api/recommend';

/**
 * 推荐流与「我的点赞 / 收藏」按 contentType 跳详情。
 * 游戏内容 Core 已下发但 UniApp 还没有对应页面，返回 null 由界面提示，不做假跳转。
 */
export function contentDetailUrl(contentType: string, contentId: string): string | null {
  switch (contentType) {
    case RECOMMEND_CONTENT_TYPE.blog:
      return `/pages/blog/detail?id=${contentId}`;
    case RECOMMEND_CONTENT_TYPE.forum:
      return `/pages/forum/detail?id=${contentId}`;
    case RECOMMEND_CONTENT_TYPE.space:
      return `/pages/space/detail?id=${contentId}`;
    case RECOMMEND_CONTENT_TYPE.video:
      return `/pages/video/detail?id=${contentId}`;
    default:
      return null;
  }
}
