import http from '@/api/http';

import type { PageResult, ToggleResultDto } from '@/types/api';
import type {
  AddBlogCommentInput,
  BlogCommentDto,
  BlogCommentQueryInput,
  BlogFavoriteDto,
  BlogPostDetailDto,
  BlogPostDto,
  BlogPostQueryInput,
  BlogTagDto,
  SaveBlogPostInput,
} from '@/types/blog';

/** 对齐 Core/modules/Blog 用户端 Controller（/api/v1/blog）；管理端动作走 /api/v1/admin/blog，不在 H5 调用 */

export async function getPosts(input: BlogPostQueryInput): Promise<PageResult<BlogPostDto>> {
  return await http.get<PageResult<BlogPostDto>, PageResult<BlogPostDto>>('/v1/blog/posts', {
    params: input,
  });
}

/** 只看自己，含草稿；status 传 0 / 1 才生效 */
export async function getMine(
  pageIndex: number,
  pageSize: number,
  status?: number,
): Promise<PageResult<BlogPostDto>> {
  return await http.get<PageResult<BlogPostDto>, PageResult<BlogPostDto>>('/v1/blog/mine', {
    params: { pageIndex, pageSize, status },
  });
}

export async function getFavorites(
  pageIndex: number,
  pageSize: number,
): Promise<PageResult<BlogFavoriteDto>> {
  return await http.get<PageResult<BlogFavoriteDto>, PageResult<BlogFavoriteDto>>(
    '/v1/blog/favorites',
    { params: { pageIndex, pageSize } },
  );
}

/** 草稿只有作者本人能读到，Core 直接返回 404 */
export async function getPost(id: string): Promise<BlogPostDetailDto> {
  return await http.get<BlogPostDetailDto, BlogPostDetailDto>(`/v1/blog/posts/${id}`);
}

export async function savePost(input: SaveBlogPostInput): Promise<string> {
  return await http.post<string, string>('/v1/blog/posts/save', input);
}

export async function deletePost(id: string): Promise<void> {
  await http.delete<void, void>(`/v1/blog/posts/${id}`);
}

/** 评论分页：Core 支持 sortBy(newest|缺省oldest) / parentId / rootOnly / authorOnly，都不传即全量升序 */
export async function getComments(
  postId: string,
  input: BlogCommentQueryInput,
): Promise<PageResult<BlogCommentDto>> {
  return await http.get<PageResult<BlogCommentDto>, PageResult<BlogCommentDto>>(
    `/v1/blog/posts/${postId}/comments`,
    { params: input },
  );
}

export async function addComment(postId: string, input: AddBlogCommentInput): Promise<string> {
  return await http.post<string, string>(`/v1/blog/posts/${postId}/comments`, input);
}

export async function deleteComment(id: string): Promise<void> {
  await http.delete<void, void>(`/v1/blog/comments/${id}`);
}

/** 评论点赞返回翻转后的状态与总数，与文章点赞互不影响 */
export async function toggleCommentLike(id: string): Promise<ToggleResultDto> {
  return await http.post<ToggleResultDto, ToggleResultDto>(`/v1/blog/comments/${id}/like`);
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
