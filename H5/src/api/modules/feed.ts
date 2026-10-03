import http from '@/api/http';

import type { RecommendFeedDto, RecommendItemDto } from '@/types/feed';
import { toFeedContentType } from '@/utils/feed';

/**
 * 对齐 Core FeedController（`api/v2/feed`，FEED0）与 RecommendController（`api/v1/recommend/home` 同一实现）。
 * home 匿名可读、following 需要登录；两者都是游标分页，游标由服务端下发，客户端不自己拼。
 */

export const FEED_PAGE_SIZE = 20;

/** 推荐池里有 H5 没有内容页的类型，在接口层就按白名单出清，页面不会拿到点不开的行 */
function keepSupported(items: RecommendItemDto[]): RecommendItemDto[] {
  return items.filter((item) => toFeedContentType(item.contentType) !== null);
}

async function loadFeed(path: string, cursor: string | null): Promise<RecommendFeedDto> {
  const feed = await http.get<RecommendFeedDto, RecommendFeedDto>(path, {
    // 首页请求不带 cursor，让服务端按空游标从候选池开头返回
    params: cursor ? { cursor, pageSize: FEED_PAGE_SIZE } : { pageSize: FEED_PAGE_SIZE },
  });
  return { items: keepSupported(feed.items), nextCursor: feed.nextCursor ?? null };
}

/** For You 推荐流：候选池为已发布时间不晚于当前时间的前 300 条，游标是池内偏移 */
export async function getFeedHome(cursor: string | null = null): Promise<RecommendFeedDto> {
  return await loadFeed('/v2/feed/home', cursor);
}

/** 关注流：只出已关注作者的已发布内容，游标是 (publishedAt, contentType, contentId) 三键 */
export async function getFeedFollowing(cursor: string | null = null): Promise<RecommendFeedDto> {
  return await loadFeed('/v2/feed/following', cursor);
}
