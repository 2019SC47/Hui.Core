/** 对齐 Core/modules/Video 用户端 DTO（/api/v1/videos，见 VideoDtos.cs） */

export interface VideoCategoryDto {
  id: string;
  name: string;
  sort: number;
}

export interface VideoQuery {
  pageIndex?: number;
  pageSize?: number;
  categoryId?: string;
  authorId?: string;
  keyword?: string;
  /** Core 排序档位：latest（缺省）/ popular / liked */
  sort?: string;
}

/** 我的稿件：草稿与已下架只对作者可见，状态由前端显式下发 */
export interface VideoMineQuery {
  pageIndex?: number;
  pageSize?: number;
  /** 0=草稿 1=已发布 2=已下架 */
  status?: number;
  keyword?: string;
}

export interface VideoDto {
  id: string;
  title: string;
  cover: string | null;
  durationSeconds: number;
  authorId: string;
  authorName: string | null;
  authorAvatar: string | null;
  categoryId: string | null;
  publishedAt: string | null;
  playCount: number;
  danmakuCount: number;
  likeCount: number;
  favoriteCount: number;
  status: number;
}

export interface VideoDetailDto extends VideoDto {
  description: string | null;
  videoUrl: string;
  tags: string[];
  danmakuEnabled: boolean;
  liked: boolean;
  favorited: boolean;
  /** 服务端记录的上次观看进度，小于 5 秒按未看过处理 */
  progressSeconds: number | null;
}

export interface SaveVideoProgressInput {
  seconds: number;
  durationSeconds: number;
}

export interface ToggleVideoResultDto {
  active: boolean;
  count: number;
}

export interface VideoCommentQuery {
  pageIndex?: number;
  pageSize?: number;
}

export interface VideoCommentDto {
  id: string;
  videoId: string;
  userId: string;
  authorName: string | null;
  authorAvatar: string | null;
  parentId: string | null;
  replyUserId: string | null;
  replyUserName: string | null;
  content: string;
  likeCount: number;
  liked: boolean;
  /** 评论者是 UP 主 */
  isAuthor: boolean;
  /** 被 UP 主置顶 */
  isTop: boolean;
  createdAt: string;
}

export interface AddVideoCommentInput {
  parentId?: string | null;
  content: string;
}

export interface SetVideoCommentTopInput {
  isTop: boolean;
}

export interface VideoDanmakuDto {
  id: string;
  videoId: string;
  userId: string;
  timeSec: number;
  content: string;
  color: string;
  /** 0=滚动 1=顶部 2=底部 */
  mode: number;
  createdAt: string;
}

export interface AddVideoDanmakuInput {
  timeSec: number;
  content: string;
  color?: string;
  mode?: number;
}

export const DANMAKU_MODE_SCROLL = 0;
export const DANMAKU_MODE_TOP = 1;
export const DANMAKU_MODE_BOTTOM = 2;

/** 投稿 / 编辑入参，对齐 Core SaveVideoInput */
export interface SaveVideoInput {
  /** 空 = 新建，有值 = 编辑 */
  id?: string | null;
  title: string;
  description?: string | null;
  cover?: string | null;
  videoUrl: string;
  durationSeconds: number;
  categoryId?: string | null;
  tags: string[];
  /** 只发 0=草稿 / 1=发布，2=已下架由管理端维护 */
  status: number;
  danmakuEnabled: boolean;
}
