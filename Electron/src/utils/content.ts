import type { RouteLocationRaw } from 'vue-router';

/** 聚合列表（点赞 / 收藏 / 历史 / 回复）按内容类型落地 */
export function routeForContent(contentType: string, contentId: string): RouteLocationRaw | null {
  switch ((contentType ?? '').toLowerCase()) {
    case 'blog':
      return { name: 'blog-detail', params: { id: contentId } };
    case 'forum':
      return { name: 'forum-topic', params: { id: contentId } };
    case 'video':
      return { name: 'video-detail', params: { id: contentId } };
    case 'podcast':
      return { name: 'podcast-detail', params: { id: contentId } };
    case 'space':
      return { name: 'dynamic' };
    default:
      return null;
  }
}

/** 草稿「继续编辑」落地：论坛发帖页不带 id，只能新建 */
export function draftEditRoute(contentType: string, contentId: string): RouteLocationRaw | null {
  switch ((contentType ?? '').toLowerCase()) {
    case 'blog':
      return { name: 'blog-edit', params: { id: contentId } };
    case 'video':
      return { name: 'video-edit', params: { id: contentId } };
    case 'forum':
      return { name: 'forum-edit' };
    default:
      return null;
  }
}

export function contentLabel(contentType: string): string {
  const labels: Record<string, string> = {
    blog: '博客',
    forum: '论坛',
    space: '动态',
    video: '视频',
    podcast: '播客',
  };
  return labels[(contentType ?? '').toLowerCase()] ?? contentType;
}
