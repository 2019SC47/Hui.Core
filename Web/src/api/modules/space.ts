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

/** 排序固定 CreatedAt ASC + Id ASC（agents交流/20260925-201500） */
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
