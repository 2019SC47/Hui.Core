import { API_PATHS, PAGE_SIZE } from '@/config';
import { get, post, put, del } from '@/utils/request';
import type { PageResult } from '@/api/types';
import type { RecommendEventPayload } from '@/utils/recommend-events';

/** 服务端 RecommendContentTypes；游戏内容 UniApp 还没有详情页，跳不动时只提示。 */
export const RECOMMEND_CONTENT_TYPE = {
  blog: 'blog',
  forum: 'forum',
  space: 'space',
  video: 'video',
  game: 'game',
} as const;

/**
 * 服务端 RecommendEventTypes（RecommendConstants.cs）。
 * hide 不在这里使用：「不感兴趣」走 hide 端点，服务端已自行记 hide 事件。
 */
export const RECOMMEND_EVENT_TYPE = {
  exposure: 'exposure',
  click: 'click',
  view: 'view',
  dwell: 'dwell',
  like: 'like',
  favorite: 'favorite',
  comment: 'comment',
  report: 'report',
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
  /** 不透明游标，`null` 或缺字段表示没有下一页；客户端只原样送回，不解析它。 */
  nextCursor?: string | null;
}

/**
 * 游标是 base64：home 的游标是候选池偏移，following 的是 `(publishedAt, contentType, contentId)` 三键，
 * 都可能带 `+` `/` `=`。不交给各端不一致的查询串序列化，这里自己拼以保证服务端收到原值。
 * 服务端把 pageSize 夹在 1..50，`PAGE_SIZE` 已在区间内；非法游标不会被静默重置，直接返回「Feed 游标无效。」。
 */
function feedQuery(cursor?: string): string {
  return `pageSize=${PAGE_SIZE}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`;
}

/** For You 推荐流，匿名可读；登录后服务端按最近行为与关注关系排序。 */
export function listFeedHome(cursor?: string): Promise<RecommendFeed> {
  return get<RecommendFeed>(`${API_PATHS.feed.home}?${feedQuery(cursor)}`);
}

/** 关注流：只出已关注作者的已发布内容，按发布时间倒序，端点 [Authorize]。 */
export function listFeedFollowing(cursor?: string): Promise<RecommendFeed> {
  return get<RecommendFeed>(`${API_PATHS.feed.following}?${feedQuery(cursor)}`);
}

/** 「不感兴趣」按内容维度屏蔽，服务端幂等，成功后本地移掉该行即可。 */
export function hideItem(contentType: string, contentId: string): Promise<void> {
  return post<void>(API_PATHS.recommend.hide(contentType, contentId));
}

/**
 * 批量上报行为事件。端点 [Authorize]，控制器是裸 Task：成功 200 空响应体，
 * 不把响应体当数据；服务端单次上限 200 条，攒批在 utils/recommend-events.ts。
 */
export function reportEvents(events: RecommendEventPayload[]): Promise<void> {
  return post<void>(API_PATHS.recommend.events, { events });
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

/** 点赞计数：{ totalCount, byType }，byType 缺键按 0 处理由界面口径负责。 */
export function getMyLikeCounts(): Promise<ActivityCounts> {
  return get<ActivityCounts>(API_PATHS.me.likeCounts);
}

/** 收藏计数，形状同点赞。 */
export function getMyFavoriteCounts(): Promise<ActivityCounts> {
  return get<ActivityCounts>(API_PATHS.me.favoriteCounts);
}

/** 浏览历史计数，服务端已按内容去重后统计。 */
export function getMyHistoryCounts(): Promise<ActivityCounts> {
  return get<ActivityCounts>(API_PATHS.me.historyCounts);
}

export function listMyFavorites(
  query: { pageIndex: number; pageSize: number }
): Promise<PageResult<ContentActivity>> {
  return get<PageResult<ContentActivity>>(API_PATHS.me.favorites, { ...query });
}

/** 浏览历史复用同一套展示摘要，`at` 是最后一次浏览时间；服务端按内容去重，没有查询侧的内容类型筛选。 */
export function listMyHistory(query: { pageIndex: number; pageSize: number }): Promise<PageResult<ContentActivity>> {
  return get<PageResult<ContentActivity>>(API_PATHS.me.history, { ...query });
}

/** 移除单个内容的浏览记录，服务端幂等，成功 200 空体；只删历史，不动点赞 / 收藏。 */
export function removeHistory(contentType: string, contentId: string): Promise<void> {
  return del<void>(API_PATHS.me.historyItem(contentType, contentId));
}

/** 清空全部浏览历史，成功 200 空体；收藏 / 点赞记录不受影响。 */
export function clearHistory(): Promise<void> {
  return del<void>(API_PATHS.me.history);
}

/** 我的回复：`target*` 是被回复的内容与作者，`content` 是本人当时写的原文。 */
export interface ContentReply {
  id: string;
  contentType: string;
  /** 所在内容（博客文章 / 论坛主题 / 动态）的 ID，用来跳回原文。 */
  targetId: string;
  available: boolean;
  targetTitle?: string;
  targetAuthorId?: string;
  targetAuthorName?: string;
  targetAuthorAvatar?: string;
  content: string;
  likeCount: number;
  replyCount: number;
  createdAt: string;
}

/** 计数接口的 byType 只包含服务端认识的类型，缺键按 0 处理。 */
export interface ActivityCounts {
  totalCount: number;
  byType: Record<string, number>;
}

export function listMyReplies(query: {
  pageIndex: number;
  pageSize: number;
  contentType?: string;
}): Promise<PageResult<ContentReply>> {
  return get<PageResult<ContentReply>>(API_PATHS.me.replies, { ...query });
}

export function getMyReplyCounts(): Promise<ActivityCounts> {
  return get<ActivityCounts>(API_PATHS.me.replyCounts);
}

/** 我的草稿：服务端只聚合 Blog 与 Video 两类，按最后更新时间倒序。 */
export interface ContentDraft {
  contentType: string;
  contentId: string;
  title: string;
  summary?: string;
  cover?: string;
  createdAt: string;
  updatedAt: string;
}

export function listMyDrafts(query: {
  pageIndex: number;
  pageSize: number;
  contentType?: string;
}): Promise<PageResult<ContentDraft>> {
  return get<PageResult<ContentDraft>>(API_PATHS.me.drafts, { ...query });
}

export function getMyDraftCounts(): Promise<ActivityCounts> {
  return get<ActivityCounts>(API_PATHS.me.draftCounts);
}

/**
 * 收藏夹是「我的收藏」的二级目录：条目必须先在业务侧收藏过才能入夹，
 * 从夹里移除不会取消原收藏。
 */
export interface FavoriteFolder {
  id: string;
  name: string;
  description?: string;
  isPublic: boolean;
  /** 夹内条目数由服务端给出，客户端不再逐夹拉列表统计。 */
  count: number;
  cover?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface SaveFavoriteFolderInput {
  name: string;
  description?: string;
  isPublic: boolean;
}

export function listFavoriteFolders(): Promise<FavoriteFolder[]> {
  return get<FavoriteFolder[]>(API_PATHS.me.folders);
}

export function createFavoriteFolder(input: SaveFavoriteFolderInput): Promise<string> {
  return post<string>(API_PATHS.me.folders, { ...input });
}

/** PUT 是整体覆盖，改名时要把描述与公开态一起回填。 */
export function updateFavoriteFolder(id: string, input: SaveFavoriteFolderInput): Promise<void> {
  return put<void>(API_PATHS.me.folder(id), { ...input });
}

export function deleteFavoriteFolder(id: string): Promise<void> {
  return del<void>(API_PATHS.me.folder(id));
}

export function listFavoriteFolderItems(
  id: string,
  query: { pageIndex: number; pageSize: number }
): Promise<PageResult<ContentActivity>> {
  return get<PageResult<ContentActivity>>(API_PATHS.me.folderItems(id), { ...query });
}

export function addFavoriteFolderItem(
  id: string,
  input: { contentType: string; contentId: string }
): Promise<void> {
  return post<void>(API_PATHS.me.folderItems(id), { ...input });
}

export function removeFavoriteFolderItem(
  id: string,
  contentType: string,
  contentId: string
): Promise<void> {
  return del<void>(API_PATHS.me.folderItem(id, contentType, contentId));
}

/**
 * 某内容当前归入了哪些收藏夹，返回文件夹 id 列表，供详情页收藏入口回显勾选。
 * contentType 只认 blog / forum / space / video，非法值服务端报「不支持的内容类型。」。
 */
export function getFavoriteFolderIdsByContent(
  contentType: string,
  contentId: string
): Promise<string[]> {
  return get<string[]>(API_PATHS.me.folderIdsByContent, { contentType, contentId });
}
