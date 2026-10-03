import { RECOMMEND_CONTENT_TYPE, type RecommendContentType } from './recommend-track';

/**
 * 推荐流的纯逻辑：服务端 contentType → H5 承接页、类型文案与图标。
 * 服务端推荐池的类型集合比 H5 能承接的页面宽（还有 game），这里只放行四种，
 * 其余既不渲染也不猜路由。图标字形来自 `common/iconfont`。
 */

export const FEED_DETAIL_ROUTE: Record<RecommendContentType, string> = {
  blog: 'blog-detail',
  forum: 'topic-detail',
  space: 'feed-detail',
  video: 'video-detail',
};

export const FEED_TYPE_LABEL: Record<RecommendContentType, string> = {
  blog: '博客',
  forum: '论坛',
  space: '动态',
  video: '视频',
};

export const FEED_TYPE_ICON: Record<RecommendContentType, string> = {
  blog: 'icon-neirongxiezuo',
  forum: 'icon-pinglun',
  space: 'icon-dongtai',
  video: 'icon-shipin',
};

const FEED_CONTENT_TYPES: readonly RecommendContentType[] = [
  RECOMMEND_CONTENT_TYPE.blog,
  RECOMMEND_CONTENT_TYPE.forum,
  RECOMMEND_CONTENT_TYPE.space,
  RECOMMEND_CONTENT_TYPE.video,
];

/** contentType 在 Core 是裸字符串，落到 H5 只认这四种 */
export function toFeedContentType(value: string): RecommendContentType | null {
  return FEED_CONTENT_TYPES.find((type) => type === value) ?? null;
}

/** 动态这类无标题内容用摘要当标题，避免卡片顶着一行空标题 */
export function feedCardTitle(item: { title?: string; summary?: string }): string {
  return item.title?.trim() || item.summary?.trim() || '';
}

/** 摘要已经被当标题用掉时不再重复渲染副标题 */
export function feedCardSummary(item: { title?: string; summary?: string }): string {
  return item.title?.trim() ? item.summary?.trim() || '' : '';
}
