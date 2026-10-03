import http from '@/api/http';

import type { PageResult, ToggleResultDto } from '@/types/api';
import type {
  AddForumReplyInput,
  ForumBoardDto,
  ForumBoardTreeDto,
  ForumFavoriteDto,
  ForumReplyDto,
  ForumTopicDetailDto,
  ForumTopicDto,
  ForumTopicQueryInput,
  SaveForumTopicInput,
} from '@/types/forum';

/** 对齐 Core/modules/Forum 用户端 Controller（/api/v1/forum），moderate 属管理动作不接入 */

export async function getBoards(): Promise<ForumBoardDto[]> {
  return await http.get<ForumBoardDto[], ForumBoardDto[]>('/v1/forum/boards');
}

export async function getBoardTree(): Promise<ForumBoardTreeDto[]> {
  return await http.get<ForumBoardTreeDto[], ForumBoardTreeDto[]>('/v1/forum/boards/tree');
}

export async function getTopics(input: ForumTopicQueryInput): Promise<PageResult<ForumTopicDto>> {
  return await http.get<PageResult<ForumTopicDto>, PageResult<ForumTopicDto>>('/v1/forum/topics', {
    params: input,
  });
}

export async function getTopic(id: string): Promise<ForumTopicDetailDto> {
  return await http.get<ForumTopicDetailDto, ForumTopicDetailDto>(`/v1/forum/topics/${id}`);
}

export async function saveTopic(input: SaveForumTopicInput): Promise<string> {
  return await http.post<string, string>('/v1/forum/topics/save', input);
}

export async function deleteTopic(id: string): Promise<void> {
  await http.delete<void, void>(`/v1/forum/topics/${id}`);
}

/** 回复按 CreatedAt + Id 升序分页（Core 2026-09-25 19:45 起） */
export async function getReplies(
  topicId: string,
  pageIndex: number,
  pageSize: number,
): Promise<PageResult<ForumReplyDto>> {
  return await http.get<PageResult<ForumReplyDto>, PageResult<ForumReplyDto>>(
    `/v1/forum/topics/${topicId}/replies`,
    { params: { pageIndex, pageSize } },
  );
}

export async function addReply(topicId: string, input: AddForumReplyInput): Promise<string> {
  return await http.post<string, string>(`/v1/forum/topics/${topicId}/replies`, input);
}

export async function deleteReply(id: string): Promise<void> {
  await http.delete<void, void>(`/v1/forum/replies/${id}`);
}

export async function toggleLike(topicId: string): Promise<ToggleResultDto> {
  return await http.post<ToggleResultDto, ToggleResultDto>(`/v1/forum/topics/${topicId}/like`);
}

export async function toggleFavorite(topicId: string): Promise<ToggleResultDto> {
  return await http.post<ToggleResultDto, ToggleResultDto>(`/v1/forum/topics/${topicId}/favorite`);
}

/* ---------- 版块订阅（ForumController，订阅与退订都是 SuccessAsync：200 + ApiResponse，data 为 null） ---------- */

export async function subscribeBoard(boardId: string): Promise<void> {
  await http.post<void, void>(`/v1/forum/boards/${boardId}/subscribe`);
}

export async function unsubscribeBoard(boardId: string): Promise<void> {
  await http.delete<void, void>(`/v1/forum/boards/${boardId}/subscribe`);
}

/** 订阅版块整表下发（无分页契约），按订阅时间倒序 */
export async function getSubscribedBoards(): Promise<ForumBoardDto[]> {
  return await http.get<ForumBoardDto[], ForumBoardDto[]>('/v1/forum/boards/subscribed');
}

/** 论坛收藏按收藏时间倒序分页（ForumService.GetFavoritesAsync） */
export async function getFavorites(
  pageIndex: number,
  pageSize: number,
): Promise<PageResult<ForumFavoriteDto>> {
  return await http.get<PageResult<ForumFavoriteDto>, PageResult<ForumFavoriteDto>>('/v1/forum/favorites', {
    params: { pageIndex, pageSize },
  });
}
