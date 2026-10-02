/** 对齐 Core `/api/v1/me` 聚合契约（Recommend 模块 UserContentActivityController），只读 */

/** Core 的 contentType 词表；game 在 H5 没有页面，类型里保留但渲染时按未知处理 */
export type ActivityContentType = 'blog' | 'forum' | 'space' | 'video' | 'game';

/** 点赞、收藏、浏览历史三种记录共用同一形状 */
export interface UserContentActivityDto {
  contentType: string;
  contentId: string;
  /** 点赞 / 收藏 / 最近一次访问的发生时间 */
  at: string;
  /** 内容下架或删除或读模型失效时为 false，此时 Core 不返回展示信息 */
  available: boolean;
  title: string | null;
  summary: string | null;
  cover: string | null;
  authorId: string | null;
  authorName: string | null;
  authorAvatar: string | null;
  publishedAt: string | null;
  progressSeconds?: number | null;
  durationSeconds?: number | null;
}

export interface FavoriteFolderDto {
  id: string;
  name: string;
  description: string | null;
  isPublic: boolean;
  count: number;
  cover: string | null;
  createdAt: string;
  updatedAt: string | null;
}

export interface SaveFavoriteFolderInput {
  name: string;
  description?: string;
  isPublic: boolean;
}

export interface UserReplyDto {
  id: string;
  contentType: string;
  targetId: string;
  available: boolean;
  targetTitle: string | null;
  targetAuthorId: string | null;
  targetAuthorName: string | null;
  targetAuthorAvatar: string | null;
  content: string;
  likeCount: number;
  replyCount: number;
  createdAt: string;
}

export interface UserReplyCountDto {
  totalCount: number;
  byType: Record<string, number>;
}

/** 点赞 / 收藏 / 浏览历史三种聚合的计数端点响应；byType 的 key 为 blog/forum/space/video，缺失按 0 处理 */
export interface UserContentActivityCountDto {
  totalCount: number;
  byType: Record<string, number>;
}

/** 草稿只做读取，继续编辑与删除仍走 Blog / Video 原接口 */
export interface UserDraftDto {
  contentType: string;
  contentId: string;
  title: string;
  summary: string | null;
  cover: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface UserDraftCountDto {
  totalCount: number;
  byType: Record<string, number>;
}

export interface ActivityQueryInput {
  pageIndex: number;
  pageSize: number;
  contentType?: string;
}

export interface ReplyQueryInput extends ActivityQueryInput {
  contentType?: string;
}

export interface DraftQueryInput extends ActivityQueryInput {
  contentType?: string;
}
