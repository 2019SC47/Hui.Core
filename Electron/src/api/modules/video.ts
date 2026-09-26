import http from '@/api/http';

import type { PageResult } from '@/types/api';
import type {
  AddVideoCommentInput,
  AddVideoDanmakuInput,
  SaveVideoInput,
  SaveVideoProgressInput,
  SetVideoCommentTopInput,
  ToggleVideoResultDto,
  VideoCategoryDto,
  VideoCommentDto,
  VideoCommentQuery,
  VideoDanmakuDto,
  VideoDetailDto,
  VideoDto,
  VideoMineQuery,
  VideoQuery,
} from '@/types/video';

/** 对齐 Core/modules/Video 用户端 Controller（/api/v1/videos） */

export async function getCategories(): Promise<VideoCategoryDto[]> {
  return await http.get<VideoCategoryDto[], VideoCategoryDto[]>('/v1/videos/categories');
}

export async function getVideos(input: VideoQuery): Promise<PageResult<VideoDto>> {
  return await http.get<PageResult<VideoDto>, PageResult<VideoDto>>('/v1/videos', {
    params: input,
  });
}

/** 我的稿件：草稿与已下架只有作者能看到 */
export async function getMineVideos(input: VideoMineQuery): Promise<PageResult<VideoDto>> {
  return await http.get<PageResult<VideoDto>, PageResult<VideoDto>>('/v1/videos/mine', {
    params: input,
  });
}

export async function getVideo(id: string): Promise<VideoDetailDto> {
  return await http.get<VideoDetailDto, VideoDetailDto>(`/v1/videos/${id}`);
}

export async function addPlay(id: string): Promise<void> {
  await http.post<void, void>(`/v1/videos/${id}/play`);
}

/** 观看进度：Core 在详情里回填 ProgressSeconds，播放器据此续播 */
export async function saveProgress(id: string, input: SaveVideoProgressInput): Promise<void> {
  await http.post<void, void>(`/v1/videos/${id}/progress`, input);
}

/** 投稿 / 编辑：status 只发 0=草稿 与 1=发布，2=已下架由管理端维护 */
export async function saveVideo(input: SaveVideoInput): Promise<string> {
  return await http.post<string, string>('/v1/videos/save', input);
}

export async function deleteVideo(id: string): Promise<void> {
  await http.delete<void, void>(`/v1/videos/${id}`);
}
export async function toggleLike(id: string): Promise<ToggleVideoResultDto> {
  return await http.post<ToggleVideoResultDto, ToggleVideoResultDto>(`/v1/videos/${id}/like`);
}

export async function toggleFavorite(id: string): Promise<ToggleVideoResultDto> {
  return await http.post<ToggleVideoResultDto, ToggleVideoResultDto>(`/v1/videos/${id}/favorite`);
}

export async function getComments(
  id: string,
  input: VideoCommentQuery,
): Promise<PageResult<VideoCommentDto>> {
  return await http.get<PageResult<VideoCommentDto>, PageResult<VideoCommentDto>>(
    `/v1/videos/${id}/comments`,
    { params: input },
  );
}

export async function addComment(id: string, input: AddVideoCommentInput): Promise<VideoCommentDto> {
  return await http.post<VideoCommentDto, VideoCommentDto>(`/v1/videos/${id}/comments`, input);
}

export async function deleteComment(id: string): Promise<void> {
  await http.delete<void, void>(`/v1/videos/comments/${id}`);
}

export async function toggleCommentLike(id: string): Promise<ToggleVideoResultDto> {
  return await http.post<ToggleVideoResultDto, ToggleVideoResultDto>(
    `/v1/videos/comments/${id}/like`,
  );
}

/** 仅 UP 主可用，Core 侧会校验作者身份 */
export async function setCommentTop(id: string, input: SetVideoCommentTopInput): Promise<void> {
  await http.put<void, void>(`/v1/videos/comments/${id}/top`, input);
}

export async function getDanmaku(id: string): Promise<VideoDanmakuDto[]> {
  return await http.get<VideoDanmakuDto[], VideoDanmakuDto[]>(`/v1/videos/${id}/danmaku`);
}

export async function addDanmaku(id: string, input: AddVideoDanmakuInput): Promise<VideoDanmakuDto> {
  return await http.post<VideoDanmakuDto, VideoDanmakuDto>(`/v1/videos/${id}/danmaku`, input);
}

export async function deleteDanmaku(id: string): Promise<void> {
  await http.delete<void, void>(`/v1/videos/danmaku/${id}`);
}

/** UP 主切换整条视频的弹幕开关，只影响展示与发送，不清空历史弹幕 */
export async function setDanmakuEnabled(id: string, enabled: boolean): Promise<void> {
  await http.put<void, void>(`/v1/videos/${id}/danmaku-enabled`, { enabled });
}
