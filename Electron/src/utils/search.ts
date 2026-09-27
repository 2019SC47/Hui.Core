import type { RouteLocationRaw } from 'vue-router';

import type { SearchItemDto } from '@/types/search';

/** 搜索结果落地路由：没有对应页面的类型统一回落到搜索页 */
export function routeForSearchItem(item: SearchItemDto, keyword: string): RouteLocationRaw {
  switch (item.type) {
    case 'blog':
      return { name: 'blog-detail', params: { id: item.id } };
    case 'forum':
      return { name: 'forum-topic', params: { id: item.id } };
    case 'video':
      return { name: 'video-detail', params: { id: item.id } };
    case 'space':
      return { name: 'dynamic' };
    default:
      return { name: 'search', query: { q: keyword, type: item.type } };
  }
}

export function typeLabel(type: string): string {
  const labels: Record<string, string> = {
    blog: '博客',
    forum: '论坛',
    space: '动态',
    video: '视频',
    podcast: '播客',
    game: '游戏',
    mall: '商城',
    user: '用户',
  };
  return labels[type] ?? type;
}
