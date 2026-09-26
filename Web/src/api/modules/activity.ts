import http from '@/api/http';

import type { PageResult } from '@/types/api';
import type {
  AddFavoriteFolderItemInput,
  FavoriteFolderDto,
  RecommendEventInput,
  RecommendFeedDto,
  SaveFavoriteFolderInput,
  UserContentActivityCountDto,
  UserContentActivityDto,
  UserContentActivityQuery,
  UserDraftCountDto,
  UserDraftDto,
  UserDraftQuery,
  UserReplyCountDto,
  UserReplyDto,
  UserReplyQuery,
} from '@/types/activity';

/**
 * 对齐 Core/modules/Recommend 用户内容活动（/api/v1/me）
 */

export async function getFavoriteFolders(): Promise<FavoriteFolderDto[]> {
  return await http.get<FavoriteFolderDto[], FavoriteFolderDto[]>('/v1/me/favorite-folders');
}

export async function getFavoriteFolderIdsByContent(
  contentType: string,
  contentId: string,
): Promise<string[]> {
  return await http.get<string[], string[]>('/v1/me/favorite-folders/by-content', {
    params: { contentType, contentId },
  });
}

export async function createFavoriteFolder(input: SaveFavoriteFolderInput): Promise<string> {
  return await http.post<string, string>('/v1/me/favorite-folders', input);
}

export async function updateFavoriteFolder(
  id: string,
  input: SaveFavoriteFolderInput,
): Promise<void> {
  await http.put<void, void>(`/v1/me/favorite-folders/${id}`, input);
}

export async function deleteFavoriteFolder(id: string): Promise<void> {
  await http.delete<void, void>(`/v1/me/favorite-folders/${id}`);
}

export async function getFavoriteFolderItems(
  id: string,
  input: UserContentActivityQuery = {},
): Promise<PageResult<UserContentActivityDto>> {
  return await http.get<PageResult<UserContentActivityDto>, PageResult<UserContentActivityDto>>(
    `/v1/me/favorite-folders/${id}/items`,
    { params: input },
  );
}

export async function addFavoriteFolderItem(
  id: string,
  input: AddFavoriteFolderItemInput,
): Promise<void> {
  await http.post<void, void>(`/v1/me/favorite-folders/${id}/items`, input);
}

export async function removeFavoriteFolderItem(
  id: string,
  contentType: string,
  contentId: string,
): Promise<void> {
  await http.delete<void, void>(
    `/v1/me/favorite-folders/${id}/items/${encodeURIComponent(contentType)}/${encodeURIComponent(contentId)}`,
  );
}

export async function getFavorites(
  input: UserContentActivityQuery = {},
): Promise<PageResult<UserContentActivityDto>> {
  return await http.get<PageResult<UserContentActivityDto>, PageResult<UserContentActivityDto>>(
    '/v1/me/favorites',
    { params: input },
  );
}

export async function getFavoriteCounts(): Promise<UserContentActivityCountDto> {
  return await http.get<UserContentActivityCountDto, UserContentActivityCountDto>('/v1/me/favorites/counts');
}

export async function getLikes(
  input: UserContentActivityQuery = {},
): Promise<PageResult<UserContentActivityDto>> {
  return await http.get<PageResult<UserContentActivityDto>, PageResult<UserContentActivityDto>>(
    '/v1/me/likes',
    { params: input },
  );
}

export async function getLikeCounts(): Promise<UserContentActivityCountDto> {
  return await http.get<UserContentActivityCountDto, UserContentActivityCountDto>('/v1/me/likes/counts');
}

export async function getHistory(
  input: UserContentActivityQuery = {},
): Promise<PageResult<UserContentActivityDto>> {
  return await http.get<PageResult<UserContentActivityDto>, PageResult<UserContentActivityDto>>(
    '/v1/me/history',
    { params: input },
  );
}

export async function getHistoryCounts(): Promise<UserContentActivityCountDto> {
  return await http.get<UserContentActivityCountDto, UserContentActivityCountDto>('/v1/me/history/counts');
}

export async function clearHistory(): Promise<void> {
  await http.delete<void, void>('/v1/me/history');
}

export async function removeHistory(contentType: string, contentId: string): Promise<void> {
  await http.delete<void, void>(
    `/v1/me/history/${encodeURIComponent(contentType)}/${encodeURIComponent(contentId)}`,
  );
}

export async function getReplies(
  input: UserReplyQuery = {},
): Promise<PageResult<UserReplyDto>> {
  return await http.get<PageResult<UserReplyDto>, PageResult<UserReplyDto>>(
    '/v1/me/replies',
    { params: input },
  );
}

export async function getReplyCounts(): Promise<UserReplyCountDto> {
  return await http.get<UserReplyCountDto, UserReplyCountDto>('/v1/me/replies/counts');
}

export async function getDrafts(
  input: UserDraftQuery = {},
): Promise<PageResult<UserDraftDto>> {
  return await http.get<PageResult<UserDraftDto>, PageResult<UserDraftDto>>(
    '/v1/me/drafts',
    { params: input },
  );
}

export async function getDraftCounts(): Promise<UserDraftCountDto> {
  return await http.get<UserDraftCountDto, UserDraftCountDto>('/v1/me/drafts/counts');
}

/**
 * 推荐与事件上报（/api/v1/recommend）
 */

export async function getRecommendHome(
  cursor?: string | null,
  pageSize = 20,
): Promise<RecommendFeedDto> {
  return await http.get<RecommendFeedDto, RecommendFeedDto>('/v1/recommend/home', {
    params: { cursor: cursor || undefined, pageSize },
  });
}

export async function reportRecommendEvents(events: RecommendEventInput[]): Promise<void> {
  if (!events.length) return;
  await http.post<void, void>('/v1/recommend/events/batch', { events });
}

export async function hideRecommendItem(contentType: string, contentId: string): Promise<void> {
  await http.post<void, void>(
    `/v1/recommend/items/${encodeURIComponent(contentType)}/${encodeURIComponent(contentId)}/hide`,
  );
}
