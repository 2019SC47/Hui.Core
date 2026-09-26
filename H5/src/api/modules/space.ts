import http from '@/api/http';

import type { PageResult, ToggleResultDto } from '@/types/api';
import type {
  AddSpaceCommentInput,
  SpaceCommentDto,
  SpacePostDetailDto,
  SpacePostDto,
  SpacePostQueryInput,
  SaveSpacePostInput,
} from '@/types/space';

/** 对齐 Core/modules/Space 用户端 Controller（/api/v1/space） */

export const SPACE_CONTENT_MAX_LENGTH = 500;

export async function getPosts(input: SpacePostQueryInput): Promise<PageResult<SpacePostDto>> {
  return await http.get<PageResult<SpacePostDto>, PageResult<SpacePostDto>>('/v1/space/posts', {
    params: input,
  });
}

export async function getPost(id: string): Promise<SpacePostDetailDto> {
  return await http.get<SpacePostDetailDto, SpacePostDetailDto>(`/v1/space/posts/${id}`);
}

export async function savePost(input: SaveSpacePostInput): Promise<string> {
  return await http.post<string, string>('/v1/space/posts/save', input);
}

export async function deletePost(id: string): Promise<void> {
  await http.delete<void, void>(`/v1/space/posts/${id}`);
}

/** 评论按 CreatedAt + Id 升序分页；动态不存在或无权查看时 Core 直接报错，不返回空数组 */
export async function getComments(
  postId: string,
  pageIndex: number,
  pageSize: number,
): Promise<PageResult<SpaceCommentDto>> {
  return await http.get<PageResult<SpaceCommentDto>, PageResult<SpaceCommentDto>>(
    `/v1/space/posts/${postId}/comments`,
    { params: { pageIndex, pageSize } },
  );
}

export async function addComment(postId: string, input: AddSpaceCommentInput): Promise<string> {
  return await http.post<string, string>(`/v1/space/posts/${postId}/comments`, input);
}

export async function deleteComment(id: string): Promise<void> {
  await http.delete<void, void>(`/v1/space/comments/${id}`);
}

export async function toggleLike(postId: string): Promise<ToggleResultDto> {
  return await http.post<ToggleResultDto, ToggleResultDto>(`/v1/space/posts/${postId}/like`);
}

/** 收藏与点赞分开计数，Core 会把这条记录同步进 /api/v1/me/favorites 聚合 */
export async function toggleFavorite(postId: string): Promise<ToggleResultDto> {
  return await http.post<ToggleResultDto, ToggleResultDto>(`/v1/space/posts/${postId}/favorite`);
}
