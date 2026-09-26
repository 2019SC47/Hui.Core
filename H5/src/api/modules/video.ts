import http from '@/api/http';

import type { PageResult, ToggleResultDto } from '@/types/api';
import type {
  AddVideoCommentInput,
  AddVideoDanmakuInput,
  SaveVideoInput,
  SaveVideoProgressInput,
  VideoCategoryDto,
  VideoCommentDto,
  VideoDanmakuDto,
  VideoDetailDto,
  VideoDto,
  VideoFavoriteDto,
  VideoMineQueryInput,
  VideoQueryInput,
} from '@/types/video';

/** 对齐 Core/modules/Video 用户端 Controller（/api/v1/videos）；上下架与治理走 /api/v1/admin/videos，不在 H5 调用 */

/** 分类只出启用项，匿名可读 */
export async function getCategories(): Promise<VideoCategoryDto[]> {
  return await http.get<VideoCategoryDto[], VideoCategoryDto[]>('/v1/videos/categories');
}

export async function getVideos(input: VideoQueryInput): Promise<PageResult<VideoDto>> {
  return await http.get<PageResult<VideoDto>, PageResult<VideoDto>>('/v1/videos', { params: input });
}

/** 草稿只有作者本人能读到，Core 对其他人直接 404 */
export async function getVideo(id: string): Promise<VideoDetailDto> {
  return await http.get<VideoDetailDto, VideoDetailDto>(`/v1/videos/${id}`);
}

export async function getMine(
  input: VideoMineQueryInput,
): Promise<PageResult<VideoDto>> {
  return await http.get<PageResult<VideoDto>, PageResult<VideoDto>>('/v1/videos/mine', {
    params: input,
  });
}

/** 收藏列表只出已发布视频，按收藏时间倒序，形状与 Blog 的收藏列表一致 */
export async function getFavorites(
  pageIndex: number,
  pageSize: number,
): Promise<PageResult<VideoFavoriteDto>> {
  return await http.get<PageResult<VideoFavoriteDto>, PageResult<VideoFavoriteDto>>(
    '/v1/videos/favorites',
    { params: { pageIndex, pageSize } },
  );
}

export async function saveVideo(input: SaveVideoInput): Promise<string> {
  return await http.post<string, string>('/v1/videos/save', input);
}

export async function deleteVideo(id: string): Promise<void> {
  await http.delete<void, void>(`/v1/videos/${id}`);
}

/** 播放计数是匿名可写的统计端点，失败不应打断播放 */
export async function addPlay(id: string): Promise<void> {
  await http.post<void, void>(`/v1/videos/${id}/play`);
}

/** 登录用户的播放进度补报：Core 按 (userId, videoId) upsert 并把 seconds 钳制到 duration；失败静默 */
export async function saveProgress(id: string, input: SaveVideoProgressInput): Promise<void> {
  await http.post<void, void>(`/v1/videos/${id}/progress`, input, { silentError: true });
}

export async function toggleLike(id: string): Promise<ToggleResultDto> {
  return await http.post<ToggleResultDto, ToggleResultDto>(`/v1/videos/${id}/like`);
}

export async function toggleFavorite(id: string): Promise<ToggleResultDto> {
  return await http.post<ToggleResultDto, ToggleResultDto>(`/v1/videos/${id}/favorite`);
}

/** 评论按 IsTop desc + CreatedAt asc + Id asc 分页，作者与被回复人昵称头像由 Core 内联返回 */
export async function getComments(
  videoId: string,
  pageIndex: number,
  pageSize: number,
): Promise<PageResult<VideoCommentDto>> {
  return await http.get<PageResult<VideoCommentDto>, PageResult<VideoCommentDto>>(
    `/v1/videos/${videoId}/comments`,
    { params: { pageIndex, pageSize } },
  );
}

/** 与 Blog 不同，Core 这里返回完整评论行，直接用于本地追加 */
export async function addComment(
  videoId: string,
  input: AddVideoCommentInput,
): Promise<VideoCommentDto> {
  return await http.post<VideoCommentDto, VideoCommentDto>(
    `/v1/videos/${videoId}/comments`,
    input,
  );
}

export async function deleteComment(id: string): Promise<void> {
  await http.delete<void, void>(`/v1/videos/comments/${id}`);
}

export async function toggleCommentLike(id: string): Promise<ToggleResultDto> {
  return await http.post<ToggleResultDto, ToggleResultDto>(`/v1/videos/comments/${id}/like`);
}

/** 置顶只对视频作者本人生效，Core 侧校验后非作者报权限错误 */
export async function setCommentTop(id: string, isTop: boolean): Promise<void> {
  await http.put<void, void>(`/v1/videos/comments/${id}/top`, { isTop });
}

/** 弹幕为全量返回（不分片），单视频弹幕量由 Core 侧控制 */
export async function getDanmaku(videoId: string): Promise<VideoDanmakuDto[]> {
  return await http.get<VideoDanmakuDto[], VideoDanmakuDto[]>(`/v1/videos/${videoId}/danmaku`);
}

export async function addDanmaku(
  videoId: string,
  input: AddVideoDanmakuInput,
): Promise<VideoDanmakuDto> {
  return await http.post<VideoDanmakuDto, VideoDanmakuDto>(`/v1/videos/${videoId}/danmaku`, input);
}

export async function deleteDanmaku(id: string): Promise<void> {
  await http.delete<void, void>(`/v1/videos/danmaku/${id}`);
}

/** UP 主切换该视频的弹幕开关，只影响展示与发送，不清空历史弹幕 */
export async function setDanmakuEnabled(id: string, enabled: boolean): Promise<void> {
  await http.put<void, void>(`/v1/videos/${id}/danmaku-enabled`, { enabled });
}
