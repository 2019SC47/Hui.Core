/** 与 Core/modules/Video 用户端 Controller（/api/v1/videos）一一对应；管理端上下架与治理走 /api/v1/admin/videos，H5 不调用 */

import type { MentionDto, MentionInput } from './mention';
import type { TopicBriefDto } from './topic';

/** Core 只认三种排序：缺省（最新发布）、popular（播放量）、liked（点赞数） */
export type VideoSort = 'latest' | 'popular' | 'liked';

export interface VideoQueryInput {
  pageIndex?: number;
  pageSize?: number;
  categoryId?: string;
  authorId?: string;
  keyword?: string;
  sort?: VideoSort;
}

/** Core 的 `video_category`，只出启用项且按 sort 升序、同 sort 按名称 */
export interface VideoCategoryDto {
  id: string;
  name: string;
  sort: number;
}

export interface VideoDto {
  id: string;
  title: string;
  cover: string | null;
  durationSeconds: number;
  authorId: string;
  /** Core 在分页后批量回填，列表与详情都直接可渲染 */
  authorName: string | null;
  authorAvatar: string | null;
  categoryId: string | null;
  publishedAt: string | null;
  playCount: number;
  danmakuCount: number;
  likeCount: number;
  favoriteCount: number;
  /** 0=草稿 1=已发布 2=已下架，列表接口只出 1（或作者本人） */
  status: number;
}

/** GET /api/v1/videos/favorites 在 VideoDto 之上带收藏时间 */
export interface VideoFavoriteDto extends VideoDto {
  favoriteAt: string;
}

export interface VideoDetailDto extends VideoDto {
  description: string | null;
  videoUrl: string;
  tags: string[];
  /** 已绑定话题；保存时回传 topicIds 由 Core 的 TopicBinding 重算绑定 */
  topicIds: string[];
  topics: TopicBriefDto[];
  danmakuEnabled: boolean;
  liked: boolean;
  favorited: boolean;
  /** 登录时 Core 回填的上次播放进度（秒），无记录为 null，匿名恒为 null */
  progressSeconds: number | null;
}

export interface SaveVideoProgressInput {
  seconds: number;
  durationSeconds: number;
}

export interface VideoMineQueryInput {
  pageIndex?: number;
  pageSize?: number;
  status?: number;
  keyword?: string;
}

export interface SaveVideoInput {
  id?: string | null;
  title: string;
  cover?: string | null;
  description?: string | null;
  videoUrl: string;
  durationSeconds: number;
  categoryId?: string | null;
  tags: string[];
  topicIds: string[];
  status: number;
  danmakuEnabled: boolean;
}

export interface VideoCommentDto {
  id: string;
  videoId: string;
  userId: string;
  /** Core 已内联评论作者昵称头像，H5 不再为评论作者打 /users/batch */
  authorName: string | null;
  authorAvatar: string | null;
  parentId: string | null;
  replyUserId: string | null;
  /** 被回复人昵称，同页作者已并入同一批回填，缺失只可能是用户已注销 */
  replyUserName: string | null;
  content: string;
  likeCount: number;
  liked: boolean;
  /** 视频 UP 主本人的评论，列表要打 UP 徽标 */
  isAuthor: boolean;
  isTop: boolean;
  createdAt: string;
  mentions: MentionDto[];
}

export interface AddVideoCommentInput {
  /** 回复目标与一级评论归属都由服务端从父评论推导（`VideoService.cs:454`），入参没有 replyUserId */
  parentId?: string | null;
  content: string;
  mentions: MentionInput[];
}

/** 0=滚动 1=顶部 2=底部 */
export type DanmakuMode = 0 | 1 | 2;

export interface VideoDanmakuDto {
  id: string;
  videoId: string;
  userId: string;
  timeSec: number;
  content: string;
  color: string;
  mode: number;
  createdAt: string;
}

export interface AddVideoDanmakuInput {
  timeSec: number;
  content: string;
  color?: string;
  mode?: number;
}
