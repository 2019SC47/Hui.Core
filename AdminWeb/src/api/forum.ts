import { get, post, put, del } from '@/utils/request'
import type { PagedResult, PagedRequest } from '@/types/api'

// -------------------------------------------------------------
// 1. 版块模型
// -------------------------------------------------------------
export interface ForumBoardItem {
  id: string
  parentId?: string | null
  code: string
  name: string
  description?: string | null
  icon?: string | null
  sort: number
  enabled: boolean
  children?: ForumBoardItem[]
}

export interface SaveForumBoardInput {
  id?: string | null
  parentId?: string | null
  code: string
  name: string
  description?: string | null
  icon?: string | null
  sort: number
  enabled: boolean
}

// -------------------------------------------------------------
// 2. 版主模型
// -------------------------------------------------------------
export interface ForumBoardManagerItem {
  boardId: string
  userId: string
  account: string
  nickname?: string | null
  createdAt: string
}

export interface SaveForumBoardManagerInput {
  boardId: string
  userId: string
}

// -------------------------------------------------------------
// 3. 帖子主题模型
// -------------------------------------------------------------
export interface ForumTopicItem {
  id: string
  boardId: string
  boardName?: string
  authorId: string
  authorName: string
  title: string
  status: number // 0: 正常, 1: 锁定不可回复, 2: 审核中, 9: 软删除
  isTop: boolean
  isEssence: boolean
  viewCount: number
  replyCount: number
  likeCount: number
  favoriteCount: number
  lastReplyAt?: string | null
  createdAt: string
}

export interface ForumTopicQueryRequest extends PagedRequest {
  boardId?: string
  authorId?: string
  status?: number
  keyword?: string
}

export interface ChangeForumTopicInput {
  status: number
  isTop: boolean
  isEssence: boolean
}

// -------------------------------------------------------------
// 4. 回帖模型
// -------------------------------------------------------------
export interface ForumReplyItem {
  id: string
  topicId: string
  userId: string
  userName?: string
  parentId?: string | null
  replyUserId?: string | null
  content: string
  createdAt: string
}

export interface ForumReplyQueryRequest extends PagedRequest {
  topicId?: string
}


// ====================== 接口服务层 ======================

// 1. 版块
export function getForumBoardsApi(): Promise<ForumBoardItem[]> {
  return get<ForumBoardItem[]>('/admin/forum/boards')
}

export function saveForumBoardApi(data: SaveForumBoardInput): Promise<string> {
  return post<string>('/admin/forum/boards/save', data)
}

export function deleteForumBoardApi(id: string): Promise<void> {
  return del<void>(`/admin/forum/boards/${id}`)
}

// 2. 版主
export function getForumBoardManagersApi(boardId?: string): Promise<ForumBoardManagerItem[]> {
  return get<ForumBoardManagerItem[]>('/admin/forum/board-managers', { boardId })
}

export function saveForumBoardManagerApi(data: SaveForumBoardManagerInput): Promise<void> {
  return post<void>('/admin/forum/board-managers', data)
}

export function deleteForumBoardManagerApi(boardId: string, userId: string): Promise<void> {
  return del<void>(`/admin/forum/board-managers/${boardId}/${userId}`)
}

// 3. 帖子主题
export function getForumTopicsApi(params: ForumTopicQueryRequest): Promise<PagedResult<ForumTopicItem>> {
  return get<PagedResult<ForumTopicItem>>('/admin/forum/topics', params as Record<string, unknown>)
}

export function changeForumTopicApi(id: string, data: ChangeForumTopicInput): Promise<void> {
  return put<void>(`/admin/forum/topics/${id}`, data)
}

export function deleteForumTopicApi(id: string): Promise<void> {
  return del<void>(`/admin/forum/topics/${id}`)
}

// 4. 回帖楼层
export function getForumRepliesPageApi(params: ForumReplyQueryRequest): Promise<PagedResult<ForumReplyItem>> {
  return get<PagedResult<ForumReplyItem>>('/admin/forum/replies/page', params as Record<string, unknown>)
}

export function deleteForumReplyApi(id: string): Promise<void> {
  return del<void>(`/admin/forum/replies/${id}`)
}
