import http from '@/api/http';

import type { PageResult, ToggleResultDto } from '@/types/api';
import type {
  AddBlogCommentInput,
  BlogCommentDto,
  BlogPostDetailDto,
  BlogPostDto,
  BlogPostQueryInput,
  BlogTagDto,
  SaveBlogPostInput,
} from '@/types/blog';

/** 对齐 Core/modules/Blog 用户端 Controller（/api/v1/blog） */

export async function getPosts(input: BlogPostQueryInput): Promise<PageResult<BlogPostDto>> {
  return await http.get<PageResult<BlogPostDto>, PageResult<BlogPostDto>>('/v1/blog/posts', {
    params: input,
  });
}

export async function getPost(id: string): Promise<BlogPostDetailDto> {
  return await http.get<BlogPostDetailDto, BlogPostDetailDto>(`/v1/blog/posts/${id}`);
}

export async function savePost(input: SaveBlogPostInput): Promise<string> {
  return await http.post<string, string>('/v1/blog/posts/save', input);
}

export async function deletePost(id: string): Promise<void> {
  await http.delete<void, void>(`/v1/blog/posts/${id}`);
}

export async function getComments(
  postId: string,
  pageIndex: number,
  pageSize: number,
): Promise<PageResult<BlogCommentDto>> {
  return await http.get<PageResult<BlogCommentDto>, PageResult<BlogCommentDto>>(
    `/v1/blog/posts/${postId}/comments`,
    { params: { pageIndex, pageSize } },
  );
}

export async function addComment(postId: string, input: AddBlogCommentInput): Promise<string> {
  return await http.post<string, string>(`/v1/blog/posts/${postId}/comments`, input);
}

export async function deleteComment(id: string): Promise<void> {
  await http.delete<void, void>(`/v1/blog/comments/${id}`);
}

export async function toggleLike(postId: string): Promise<ToggleResultDto> {
  return await http.post<ToggleResultDto, ToggleResultDto>(`/v1/blog/posts/${postId}/like`);
}

export async function toggleFavorite(postId: string): Promise<ToggleResultDto> {
  return await http.post<ToggleResultDto, ToggleResultDto>(`/v1/blog/posts/${postId}/favorite`);
}

export async function getTags(): Promise<BlogTagDto[]> {
  return await http.get<BlogTagDto[], BlogTagDto[]>('/v1/blog/tags');
}
