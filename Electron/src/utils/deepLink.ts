import type { RouteLocationRaw } from 'vue-router';

/** 协议唤起目标：内容页直接给路由，会话走 chat store 定位 */
export interface DeepLinkTarget {
  route?: RouteLocationRaw;
  sessionId?: string;
}

/**
 * 解析 aster:// 深链。aster://app 是渲染进程自身地址，不进入解析。
 * 支持：video / blog / forum / chat / disk / search / notifications
 */
export function parseDeepLink(url: string): DeepLinkTarget | null {
  const match = /^aster:\/\/([^?]+)/i.exec(url.trim());
  if (!match) {
    return null;
  }
  const segments = match[1].split('/').filter(Boolean);
  if (!segments.length || segments[0] === 'app') {
    return null;
  }
  const [scope, id] = segments;
  switch (scope) {
    case 'video':
      return id ? { route: { name: 'video-detail', params: { id } } } : { route: { name: 'videos' } };
    case 'blog':
      return id ? { route: { name: 'blog-detail', params: { id } } } : { route: { name: 'blog' } };
    case 'forum':
      return id ? { route: { name: 'forum-topic', params: { id } } } : { route: { name: 'forum' } };
    case 'chat':
      return { sessionId: id ?? '' };
    case 'disk':
      return { route: { name: 'disk' } };
    case 'search':
      return { route: { name: 'search', query: id ? { q: decodeURIComponent(id) } : {} } };
    case 'notifications':
      return { route: { name: 'notifications' } };
    default:
      return null;
  }
}
