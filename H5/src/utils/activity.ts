import type { RouteLocationRaw } from 'vue-router';

/** Core 的 contentType 词表（blog / forum / space / video / game）在 H5 侧的展示与跳转映射 */

const detailRoutes: Record<string, string> = {
  blog: 'blog-detail',
  forum: 'topic-detail',
  space: 'feed-detail',
  video: 'video-detail',
};

/** 草稿只有 Blog 与 Video 有，继续编辑回到各自写作页 */
const editRoutes: Record<string, string> = {
  blog: 'blog-edit',
  video: 'video-edit',
};

const labels: Record<string, string> = {
  blog: '博客',
  forum: '主题',
  space: '动态',
  video: '视频',
  game: '游戏',
};

export function contentTypeLabel(contentType: string): string {
  return labels[contentType] ?? '内容';
}

export function detailTarget(contentType: string, contentId: string): RouteLocationRaw | null {
  const name = detailRoutes[contentType];
  return name ? { name, params: { id: contentId } } : null;
}

export function draftTarget(contentType: string, contentId: string): RouteLocationRaw | null {
  const name = editRoutes[contentType];
  return name ? { name, params: { id: contentId } } : null;
}
