import http from '@/api/http';

import type { PageResult } from '@/types/api';
import type {
  ActivityQueryInput,
  DraftQueryInput,
  FavoriteFolderDto,
  ReplyQueryInput,
  SaveFavoriteFolderInput,
  UserContentActivityCountDto,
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

/** 点赞总数与分类型计数；只在进页拉一次 */
export async function getLikeCounts(): Promise<UserContentActivityCountDto> {
  return await http.get<UserContentActivityCountDto, UserContentActivityCountDto>('/v1/me/likes/counts');
}

/**
 * 跨 Blog / Forum / Space / Video 的收藏聚合，单类型的收藏列表仍走各自模块
 */
export async function getFavorites(
  input: ActivityQueryInput,
): Promise<PageResult<UserContentActivityDto>> {
  return await http.get<PageResult<UserContentActivityDto>, PageResult<UserContentActivityDto>>(
    '/v1/me/favorites',
    { params: input },
  );
}

/** 收藏总数与分类型计数 */
export async function getFavoriteCounts(): Promise<UserContentActivityCountDto> {
  return await http.get<UserContentActivityCountDto, UserContentActivityCountDto>(
    '/v1/me/favorites/counts',
  );
}

export async function getFavoriteFolders(): Promise<FavoriteFolderDto[]> {
  return await http.get<FavoriteFolderDto[], FavoriteFolderDto[]>('/v1/me/favorite-folders');
}

/**
 * 返回包含该内容的收藏夹 id 列表（List<Guid>）；用于内容详情页「归入哪些文件夹」回显。
 * 内容从未被归入时返回空数组，不是错误。
 */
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

/** 浏览历史去重后的总数与分类型计数 */
export async function getHistoryCounts(): Promise<UserContentActivityCountDto> {
  return await http.get<UserContentActivityCountDto, UserContentActivityCountDto>('/v1/me/history/counts');
}

/** Core 的删除端点是 SuccessAsync：200 + ApiResponse（data 为 null），axios 视为成功即可 */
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
