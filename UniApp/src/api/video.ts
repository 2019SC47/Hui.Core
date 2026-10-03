import { API_PATHS } from '@/config';
import { del, get, post, put } from '@/utils/request';
import type { MentionDto, MentionInput, PageResult } from '@/api/types';

/**
 * 对齐 Core/modules/Video 用户端 Controller（/api/v1/videos）；
 * save（创作投稿）仍走 H5 创作端，UniApp 不消费。
 */

/** 状态三值：0 草稿、1 已发布、2 已下架；列表只出已发布，详情额外放行作者本人的非发布稿。 */
export const VIDEO_STATUS = {
  draft: 0,
  published: 1,
  offline: 2,
} as const;

export const VIDEO_STATUS_TEXT: Record<number, string> = {
  [VIDEO_STATUS.draft]: '草稿',
  [VIDEO_STATUS.published]: '已发布',
  [VIDEO_STATUS.offline]: '已下架',
};

/** Core 的 sort 只认三种：缺省 = 最新发布，popular = 播放量，liked = 点赞数。 */
export type VideoSort = 'popular' | 'liked';

/** Core 的 video_category，只出启用项，sort 升序、同值按名称，匿名可读。 */
export interface VideoCategory {
  id: string;
  name: string;
  sort: number;
}

/** 可选空参一律省略：请求层 toQuery 会剔除空值，fetcher 侧也传 undefined 双保险。 */
export interface VideoQuery {
  pageIndex: number;
  pageSize: number;
  categoryId?: string;
  /** 他人主页「他的视频」场景；Core 不校验该筛选的登录态。 */
  authorId?: string;
  keyword?: string;
  sort?: VideoSort;
}

export interface VideoMineQuery {
  pageIndex: number;
  pageSize: number;
  status?: number;
  keyword?: string;
}

export interface Video {
  id: string;
  title: string;
  /** 站内相对路径，image 组件要经 toFileUrl 拼绝对地址。 */
  cover: string | null;
  durationSeconds: number;
  authorId: string;
  /** 昵称 → 姓名 → 账号的兜底显示名，Core 分页后批量回填，列表 / 详情直接渲染，不再调 users/batch。 */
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

/** GET favorites 在 Video 之上带收藏时间，只出已发布视频，按收藏时间倒序。 */
export interface VideoFavorite extends Video {
  favoriteAt: string;
}

export interface VideoDetail extends Video {
  description: string | null;
  /** Core 的公开 Storage 直链（站内相对路径），播放器用前要拼绝对地址。 */
  videoUrl: string;
  tags: string[];
  danmakuEnabled: boolean;
  /** 未登录时 Core 恒回 false，不能当作真实的「未点赞」状态展示。 */
  liked: boolean;
  favorited: boolean;
  /** 登录且有记录时 Core 回填续播位置；未登录 / 无记录为 null。 */
  progressSeconds?: number | null;
}

/** 点赞 / 收藏切换返回最新状态与总数，直接覆写本地值，不重拉详情。 */
export interface VideoToggleResult {
  active: boolean;
  count: number;
}

/**
 * 评论按 置顶倒序 → 创建时间正序 → Id 正序 分页；
 * 评论人与回复对象资料由 Core 内联下发，本页不再走 users/batch。
 */
export interface VideoComment {
  id: string;
  videoId: string;
  userId: string;
  authorName: string | null;
  /** 站内相对路径，展示前经 toFileUrl 拼绝对地址。 */
  authorAvatar: string | null;
  parentId: string | null;
  replyUserId: string | null;
  replyUserName: string | null;
  content: string;
  likeCount: number;
  liked: boolean;
  /** 视频 UP 主本人的评论，要打 UP 徽标。 */
  isAuthor: boolean;
  isTop: boolean;
  createdAt: string;
  mentions: MentionDto[];
}

/** Core 的 AddVideoCommentInput 只认 parentId + content + mentions，回复目标由服务端从父评论推导。 */
export interface AddVideoCommentInput {
  parentId?: string;
  content: string;
  mentions: MentionInput[];
}

/** 0 滚动、1 顶部、2 底部，与 Core AddVideoDanmakuInput 的 Mode 一致。 */
export interface VideoDanmaku {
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
  /** 缺省 #ffffff；只接受 #rrggbb。 */
  color?: string;
  mode?: number;
}

export function listVideoCategories(): Promise<VideoCategory[]> {
  return get<VideoCategory[]>(API_PATHS.video.categories);
}

/** 匿名可读；未传的筛选条件不要出现在查询串里。 */
export function listVideos(query: VideoQuery): Promise<PageResult<Video>> {
  return get<PageResult<Video>>(API_PATHS.video.list, { ...query });
}

/** 草稿 / 下架只有作者本人能读到，其他人 404。 */
export function getVideo(id: string): Promise<VideoDetail> {
  return get<VideoDetail>(API_PATHS.video.detail(id));
}

/** 端点 [Authorize]，按 更新时间 / 创建时间 倒序，调用方先过 requireLogin。 */
export function listMyVideos(query: VideoMineQuery): Promise<PageResult<Video>> {
  return get<PageResult<Video>>(API_PATHS.video.mine, { ...query });
}

/** 端点 [Authorize]，只有分页参数。 */
export function listVideoFavorites(
  pageIndex: number,
  pageSize: number
): Promise<PageResult<VideoFavorite>> {
  return get<PageResult<VideoFavorite>>(API_PATHS.video.favorites, { pageIndex, pageSize });
}

/** 播放计数是匿名可写的统计端点，只对已发布视频累加，失败不应打断播放。 */
export function addVideoPlay(id: string): Promise<void> {
  return post<void>(API_PATHS.video.play(id));
}

/** Core 的 SaveVideoProgressInput：两值都要求 ≥ 0，seconds 由服务端 clamp 到 duration。 */
export interface SaveVideoProgressInput {
  seconds: number;
  durationSeconds: number;
}

/** 端点 [Authorize]，按 (UserId,VideoId) upsert，成功 200 + ApiResponse（data 为 null）；非已发布视频服务端报错，调用方自行静默。 */
export function saveVideoProgress(id: string, input: SaveVideoProgressInput): Promise<void> {
  return post<void>(API_PATHS.video.progress(id), { ...input });
}

/** 端点 [Authorize]，未登录会 401，调用方先过 requireLogin。 */
export function toggleVideoLike(id: string): Promise<VideoToggleResult> {
  return post<VideoToggleResult>(API_PATHS.video.like(id));
}

export function toggleVideoFavorite(id: string): Promise<VideoToggleResult> {
  return post<VideoToggleResult>(API_PATHS.video.favorite(id));
}

export function listVideoComments(
  videoId: string,
  pageIndex: number,
  pageSize: number
): Promise<PageResult<VideoComment>> {
  return get<PageResult<VideoComment>>(API_PATHS.video.comments(videoId), { pageIndex, pageSize });
}

/** 与 Blog 不同，Core 这里返回完整评论行，可直接用于本地追加。 */
export function addVideoComment(
  videoId: string,
  input: AddVideoCommentInput
): Promise<VideoComment> {
  return post<VideoComment>(API_PATHS.video.comments(videoId), { ...input });
}

/** 只能删自己的评论，服务端连带删除其下回复。 */
export function deleteVideoComment(id: string): Promise<void> {
  return del<void>(API_PATHS.video.comment(id));
}

/** 删除自己的视频，服务端连带清评论 / 弹幕 / 点赞收藏 / 播放进度与推荐条目；成功 200 + ApiResponse（data 为 null）。 */
export function deleteVideo(id: string): Promise<void> {
  return del<void>(API_PATHS.video.detail(id));
}

/**
 * 评论置顶是开关不是排名：核心路由为 PUT /api/v1/videos/comments/{id}/top（无视频段），
 * 取消置顶就是再发一次 isTop: false；只有视频作者可调用，成功 200 + data null。
 */
export function setVideoCommentTop(commentId: string, isTop: boolean): Promise<void> {
  return put<void>(API_PATHS.video.commentTop(commentId), { isTop });
}

/** 只能删自己的弹幕（服务端按弹幕行归属校验），成功 200 + data null，服务端同时把 danmakuCount -1。 */
export function deleteDanmaku(danmakuId: string): Promise<void> {
  return del<void>(API_PATHS.video.danmakuItem(danmakuId));
}

/** 视频作者的弹幕总开关，非作者服务端 403；成功 200 + data null，本地同步 danmakuEnabled 即可。 */
export function setDanmakuEnabled(id: string, enabled: boolean): Promise<void> {
  return put<void>(API_PATHS.video.danmakuEnabled(id), { enabled });
}

export function toggleVideoCommentLike(id: string): Promise<VideoToggleResult> {
  return post<VideoToggleResult>(API_PATHS.video.commentLike(id));
}

/** 全量返回（不分片），timeSec 升序、同值按创建时间；视频关闭弹幕时 Core 直接回空数组。 */
export function listDanmaku(videoId: string): Promise<VideoDanmaku[]> {
  return get<VideoDanmaku[]>(API_PATHS.video.danmaku(videoId));
}

/** 端点 [Authorize]，成功后服务端 danmakuCount 已 +1，本地同步累加即可。 */
export function addDanmaku(videoId: string, input: AddVideoDanmakuInput): Promise<VideoDanmaku> {
  return post<VideoDanmaku>(API_PATHS.video.danmaku(videoId), { ...input });
}
