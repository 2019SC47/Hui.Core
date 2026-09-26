import { API_PATHS, PAGE_SIZE } from '@/config';
import { get, post } from '@/utils/request';
import type { PageResult } from '@/api/types';

/** 服务端 RecommendContentTypes；视频 / 游戏内容 UniApp 还没有详情页，跳不动时只提示。 */
export const RECOMMEND_CONTENT_TYPE = {
  blog: 'blog',
  forum: 'forum',
  space: 'space',
  video: 'video',
  game: 'game',
} as const;

export const RECOMMEND_CONTENT_TYPE_TEXT: Record<string, string> = {
  [RECOMMEND_CONTENT_TYPE.blog]: '博客',
  [RECOMMEND_CONTENT_TYPE.forum]: '论坛',
  [RECOMMEND_CONTENT_TYPE.space]: '动态',
  [RECOMMEND_CONTENT_TYPE.video]: '视频',
  [RECOMMEND_CONTENT_TYPE.game]: '游戏',
};

/** 推荐卡片：展示字段全部由服务端内联，客户端不再二次查详情或补作者资料。 */
export interface RecommendItem {
  contentType: string;
  contentId: string;
  title?: string;
  summary?: string;
  cover?: string;
  authorId?: string;
  authorName?: string;
  authorAvatar?: string;
  publishedAt: string;
  /** 服务端直接给中文理由文案（「来自你关注的作者」等），不是待映射的代码。 */
  reason: string;
}

export interface RecommendFeed {
  items: RecommendItem[];
  /** 不透明游标，`null` 表示没有下一页；服务端内部按偏移量实现，客户端不解析它。 */
  nextCursor?: string | null;
}

export function listHome(cursor?: string): Promise<RecommendFeed> {
  /**
   * 游标是 base64（含 `+` `=`），各端对 GET 参数的序列化规则不一致，`+` 被当成就变成空格导致翻页失效，
   * 所以这里自己拼查询串。
   */
  const query = `pageSize=${PAGE_SIZE}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`;

  return get<RecommendFeed>(`${API_PATHS.recommend.home}?${query}`);
}

/** 「不感兴趣」按内容维度屏蔽，服务端幂等，成功后本地移掉该行即可。 */
export function hideItem(contentType: string, contentId: string): Promise<void> {
  return post<void>(API_PATHS.recommend.hide(contentType, contentId));
}

/** 点赞 / 收藏聚合里的一条，字段与推荐卡片同一套展示摘要。 */
export interface ContentActivity {
  contentType: string;
  contentId: string;
  /** 点赞 / 收藏发生的时间，不是内容发布时间。 */
  at: string;
  /** 内容已删除或被禁用时为 false，此时展示字段不下发。 */
  available: boolean;
  title?: string;
  summary?: string;
  cover?: string;
  authorId?: string;
  authorName?: string;
  authorAvatar?: string;
  publishedAt?: string;
}

export function listMyLikes(query: { pageIndex: number; pageSize: number }): Promise<PageResult<ContentActivity>> {
  return get<PageResult<ContentActivity>>(API_PATHS.me.likes, { ...query });
}

export function listMyFavorites(
  query: { pageIndex: number; pageSize: number }
): Promise<PageResult<ContentActivity>> {
  return get<PageResult<ContentActivity>>(API_PATHS.me.favorites, { ...query });
}
