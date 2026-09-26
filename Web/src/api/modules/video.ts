import http from '@/api/http';

import type { PageResult } from '@/types/api';
import type {
  AddVideoCommentInput,
  AddVideoDanmakuInput,
  ToggleVideoResultDto,
  VideoCategoryDto,
  VideoCommentDto,
  VideoCommentQuery,
  VideoDanmakuDto,
  VideoDetailDto,
  VideoDto,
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

export async function getVideo(id: string): Promise<VideoDetailDto> {
  return await http.get<VideoDetailDto, VideoDetailDto>(`/v1/videos/${id}`);
}

export async function addPlay(id: string): Promise<void> {
  await http.post<void, void>(`/v1/videos/${id}/play`);
}

export async function saveProgress(
  id: string,
  input: import('@/types/video').SaveVideoProgressInput,
): Promise<void> {
  await http.post<void, void>(`/v1/videos/${id}/progress`, input);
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

export async function getDanmaku(id: string): Promise<VideoDanmakuDto[]> {
  return await http.get<VideoDanmakuDto[], VideoDanmakuDto[]>(`/v1/videos/${id}/danmaku`);
}

export async function addDanmaku(
  id: string,
  input: AddVideoDanmakuInput,
): Promise<VideoDanmakuDto> {
  return await http.post<VideoDanmakuDto, VideoDanmakuDto>(`/v1/videos/${id}/danmaku`, input);
}

export async function deleteDanmaku(id: string): Promise<void> {
  await http.delete<void, void>(`/v1/videos/danmaku/${id}`);
}

export async function saveVideo(input: import('@/types/video').SaveVideoInput): Promise<string> {
  return await http.post<string, string>('/v1/videos/save', input);
}

export async function deleteVideo(id: string): Promise<void> {
  await http.delete<void, void>(`/v1/videos/${id}`);
}

export async function getMineVideos(
  input: import('@/types/video').VideoMineQuery = {},
): Promise<PageResult<VideoDto>> {
  return await http.get<PageResult<VideoDto>, PageResult<VideoDto>>('/v1/videos/mine', {
    params: input,
  });
}

export async function toggleCommentLike(id: string): Promise<ToggleVideoResultDto> {
  return await http.post<ToggleVideoResultDto, ToggleVideoResultDto>(`/v1/videos/comments/${id}/like`);
}

export async function setCommentTop(
  id: string,
  input: import('@/types/video').SetVideoCommentTopInput,
): Promise<void> {
  await http.put<void, void>(`/v1/videos/comments/${id}/top`, input);
}
