import http from '@/api/http';

import type { PageResult } from '@/types/api';
import type {
  ActivityQueryInput,
  DraftQueryInput,
  FavoriteFolderDto,
  ReplyQueryInput,
  SaveFavoriteFolderInput,
  UserContentActivityDto,
  UserDraftCountDto,
  UserDraftDto,
  UserReplyCountDto,
  UserReplyDto,
} from '@/types/activity';

/** 对齐 Core/modules/Recommend 的 UserContentActivityController（/api/v1/me），全部需要登录，只读 */

export async function getLikes(input: ActivityQueryInput): Promise<PageResult<UserContentActivityDto>> {
  return await http.get<PageResult<UserContentActivityDto>, PageResult<UserContentActivityDto>>(
    '/v1/me/likes',
    { params: input },
  );
}

/** 跨 Blog / Forum / Space / Video 的收藏聚合，单类型的收藏列表仍走各自模块 */
export async function getFavorites(
  input: ActivityQueryInput,
): Promise<PageResult<UserContentActivityDto>> {
  return await http.get<PageResult<UserContentActivityDto>, PageResult<UserContentActivityDto>>(
    '/v1/me/favorites',
    { params: input },
  );
}

export async function getFavoriteFolders(): Promise<FavoriteFolderDto[]> {
  return await http.get<FavoriteFolderDto[], FavoriteFolderDto[]>('/v1/me/favorite-folders');
}

export async function createFavoriteFolder(input: SaveFavoriteFolderInput): Promise<string> {
  return await http.post<string, string>('/v1/me/favorite-folders', input);
}

export async function updateFavoriteFolder(id: string, input: SaveFavoriteFolderInput): Promise<void> {
  await http.put<void, void>(`/v1/me/favorite-folders/${id}`, input);
}

export async function deleteFavoriteFolder(id: string): Promise<void> {
  await http.delete<void, void>(`/v1/me/favorite-folders/${id}`);
}

export async function getFavoriteFolderItems(
  id: string,
  input: ActivityQueryInput,
): Promise<PageResult<UserContentActivityDto>> {
  return await http.get<PageResult<UserContentActivityDto>, PageResult<UserContentActivityDto>>(
    `/v1/me/favorite-folders/${id}/items`,
    { params: input },
  );
}

export async function addFavoriteFolderItem(id: string, contentType: string, contentId: string): Promise<void> {
  await http.post<void, void>(`/v1/me/favorite-folders/${id}/items`, { contentType, contentId });
}

export async function removeFavoriteFolderItem(id: string, contentType: string, contentId: string): Promise<void> {
  await http.delete<void, void>(`/v1/me/favorite-folders/${id}/items/${contentType}/${contentId}`);
}

/** 浏览历史由 recommend_event 的 view / dwell 去重而来，同一内容只出最近一次 */
export async function getHistory(input: ActivityQueryInput): Promise<PageResult<UserContentActivityDto>> {
  return await http.get<PageResult<UserContentActivityDto>, PageResult<UserContentActivityDto>>(
    '/v1/me/history',
    { params: input },
  );
}

/** Core 的删除端点返回 200 空响应（非 204），axios 视为成功即可 */
export async function removeHistory(contentType: string, contentId: string): Promise<void> {
  await http.delete<void, void>(`/v1/me/history/${contentType}/${contentId}`);
}

export async function clearHistory(): Promise<void> {
  await http.delete<void, void>('/v1/me/history');
}

export async function getReplies(input: ReplyQueryInput): Promise<PageResult<UserReplyDto>> {
  return await http.get<PageResult<UserReplyDto>, PageResult<UserReplyDto>>('/v1/me/replies', {
    params: input,
  });
}

export async function getReplyCounts(): Promise<UserReplyCountDto> {
  return await http.get<UserReplyCountDto, UserReplyCountDto>('/v1/me/replies/counts');
}

export async function getDrafts(input: DraftQueryInput): Promise<PageResult<UserDraftDto>> {
  return await http.get<PageResult<UserDraftDto>, PageResult<UserDraftDto>>('/v1/me/drafts', {
    params: input,
  });
}

export async function getDraftCounts(): Promise<UserDraftCountDto> {
  return await http.get<UserDraftCountDto, UserDraftCountDto>('/v1/me/drafts/counts');
}
