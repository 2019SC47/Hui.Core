import http from '@/api/http';

import type { PageResult, ToggleResultDto } from '@/types/api';
import type { SaveSpacePostInput, SpacePostDto } from '@/types/space';

/** 对齐 Core/modules/Space 用户端 Controller（/api/v1/space） */

export async function getPosts(pageIndex: number, pageSize: number, userId?: string): Promise<PageResult<SpacePostDto>> {
  return await http.get<PageResult<SpacePostDto>, PageResult<SpacePostDto>>('/v1/space/posts', {
    params: { pageIndex, pageSize, userId },
  });
}

export async function savePost(input: SaveSpacePostInput): Promise<string> {
  return await http.post<string, string>('/v1/space/posts/save', input);
}

export async function deletePost(id: string): Promise<void> {
  await http.delete<void, void>(`/v1/space/posts/${id}`);
}

export async function toggleLike(postId: string): Promise<ToggleResultDto> {
  return await http.post<ToggleResultDto, ToggleResultDto>(`/v1/space/posts/${postId}/like`);
}
