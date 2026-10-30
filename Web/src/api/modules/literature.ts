import http from '@/api/http';
import type { PageResult } from '@/types/api';

export interface LiteratureWork {
  id: string;
  authorId: string;
  authorName: string;
  title: string;
  summary: string | null;
  coverFileId: string | null;
  categoryName: string;
  status: number;
  totalWords: number;
  chapterCount: number;
  viewCount: number;
  createdAt: string;
  updatedAt: string | null;
}

export interface LiteratureChapterSummary {
  id: string;
  workId: string;
  volumeId: string;
  title: string;
  sortOrder: number;
  wordCount: number;
  status: number;
  publishedAt: string | null;
}

export interface LiteratureVolume {
  id: string;
  workId: string;
  title: string;
  sortOrder: number;
  chapters: LiteratureChapterSummary[];
}

export interface LiteratureWorkDetail extends LiteratureWork {
  favoriteCount: number;
  commentCount: number;
  revision: number;
  inBookshelf: boolean;
  readingChapterId: string | null;
  readingPosition: number | null;
  volumes: LiteratureVolume[];
}

export interface LiteratureChapterDetail extends LiteratureChapterSummary {
  workTitle: string;
  volumeTitle: string;
  content: string;
  revision: number;
  prevChapterId: string | null;
  nextChapterId: string | null;
}

export interface LiteratureChapterDraft {
  title: string;
  sortOrder: number;
  draftContent: string;
  revision: number;
}

export interface LiteratureBookshelfItem {
  id: string;
  workId: string;
  workTitle: string;
  coverFileId: string | null;
  authorName: string;
  categoryName: string;
  latestChapterTitle: string | null;
  readingChapterTitle: string | null;
  readingPosition: number | null;
  joinedAt: string;
}

export interface LiteratureProgress {
  workId: string;
  chapterId: string;
  chapterTitle: string;
  position: number;
  updatedAt: string;
}

export interface LiteratureWorkInput {
  title: string;
  summary: string | null;
  categoryName: string;
  coverFileId: string | null;
}

export const getLiteratureWorks = (params: { pageIndex: number; pageSize: number; keyword?: string; categoryName?: string; sort?: string }) =>
  http.get<PageResult<LiteratureWork>, PageResult<LiteratureWork>>('/v1/literature/works', { params });

export const getMyLiteratureWorks = (params: { pageIndex: number; pageSize: number }) =>
  http.get<PageResult<LiteratureWork>, PageResult<LiteratureWork>>('/v1/literature/works/mine', { params });

export const getLiteratureWork = (id: string) =>
  http.get<LiteratureWorkDetail, LiteratureWorkDetail>(`/v1/literature/works/${id}`);

export const createLiteratureWork = (input: LiteratureWorkInput) =>
  http.post<{ id: string }, { id: string }>('/v1/literature/works', input);

export const updateLiteratureWork = (id: string, input: LiteratureWorkInput) =>
  http.put<void, void>(`/v1/literature/works/${id}`, input);

export const createLiteratureVolume = (workId: string, title: string, sortOrder: number) =>
  http.post<{ id: string }, { id: string }>(`/v1/literature/works/${workId}/volumes`, { title, sortOrder });

export const updateLiteratureVolume = (id: string, title: string, sortOrder: number) =>
  http.put<void, void>(`/v1/literature/volumes/${id}`, { title, sortOrder });

export const createLiteratureChapter = (workId: string, volumeId: string, title: string, sortOrder: number, content = '') =>
  http.post<{ id: string }, { id: string }>(`/v1/literature/works/${workId}/chapters`, { volumeId, title, sortOrder, content });

export const saveLiteratureDraft = (id: string, input: { title: string; sortOrder: number; content: string; expectedRevision: number }) =>
  http.put<void, void>(`/v1/literature/chapters/${id}/draft`, input);

export const publishLiteratureChapter = (id: string, expectedRevision: number) =>
  http.post<void, void>(`/v1/literature/chapters/${id}/publish`, { expectedRevision });

export const getLiteratureChapter = (id: string) =>
  http.get<LiteratureChapterDetail, LiteratureChapterDetail>(`/v1/literature/chapters/${id}`);

export const getLiteratureChapterDraft = (id: string) =>
  http.get<LiteratureChapterDraft, LiteratureChapterDraft>(`/v1/literature/chapters/${id}/draft`);

export const getLiteratureBookshelf = () =>
  http.get<LiteratureBookshelfItem[], LiteratureBookshelfItem[]>('/v1/literature/bookshelf');

export const addLiteratureBookshelf = (workId: string) =>
  http.post<void, void>(`/v1/literature/bookshelf/${workId}`);

export const removeLiteratureBookshelf = (workId: string) =>
  http.delete<void, void>(`/v1/literature/bookshelf/${workId}`);

export const getLiteratureProgress = (workId: string) =>
  http.get<LiteratureProgress | null, LiteratureProgress | null>(`/v1/literature/progress/${workId}`);

export const saveLiteratureProgress = (workId: string, chapterId: string, position: number) =>
  http.post<void, void>('/v1/literature/progress', { workId, chapterId, position });

export interface LiteratureComment {
  id: string;
  workId: string;
  chapterId: string | null;
  chapterTitle: string | null;
  userId: string;
  userName: string;
  userAvatar: string | null;
  parentId: string | null;
  rootId: string | null;
  content: string;
  likeCount: number;
  replyCount: number;
  isLiked: boolean;
  isTop: boolean;
  status: number;
  createdAt: string;
}

export interface LiteratureCommentQuery {
  workId: string;
  chapterId?: string;
  rootId?: string;
  sort?: string;
  pageIndex: number;
  pageSize: number;
}

export interface CreateLiteratureCommentInput {
  workId: string;
  chapterId?: string;
  parentId?: string;
  content: string;
}

export const getLiteratureComments = (params: LiteratureCommentQuery) =>
  http.get<PageResult<LiteratureComment>, PageResult<LiteratureComment>>('/v1/literature/comments', { params });

export const createLiteratureComment = (input: CreateLiteratureCommentInput) =>
  http.post<string, string>('/v1/literature/comments', input);

export const likeLiteratureComment = (id: string) =>
  http.post<void, void>(`/v1/literature/comments/${id}/like`);

export const unlikeLiteratureComment = (id: string) =>
  http.delete<void, void>(`/v1/literature/comments/${id}/like`);

export const deleteLiteratureComment = (id: string) =>
  http.delete<void, void>(`/v1/literature/comments/${id}`);

