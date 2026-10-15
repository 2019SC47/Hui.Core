import { get, post } from '@/utils/request'
import type { PagedResult } from '@/types/api'

export interface LiteratureWorkQuery {
  keyword?: string
  status?: number
  pageIndex?: number
  pageSize?: number
}

export interface LiteratureWork {
  id: string
  authorId: string
  authorAccount: string
  authorName: string
  title: string
  summary?: string | null
  categoryName: string
  status: number
  totalWords: number
  chapterCount: number
  viewCount: number
  createdAt: string
  updatedAt?: string | null
}

export interface LiteratureChapter {
  id: string
  workId: string
  volumeId: string
  volumeTitle: string
  volumeSort: number
  title: string
  sortOrder: number
  wordCount: number
  status: number
  publishedAt?: string | null
}

export interface ChangeLiteratureStatusInput {
  status: number
  reason: string
}

export function getLiteratureWorksApi(params: LiteratureWorkQuery): Promise<PagedResult<LiteratureWork>> {
  return get<PagedResult<LiteratureWork>>('/admin/literature/works', params as Record<string, unknown>)
}

export function getLiteratureChaptersApi(workId: string): Promise<LiteratureChapter[]> {
  return get<LiteratureChapter[]>(`/admin/literature/works/${workId}/chapters`)
}

export function changeLiteratureWorkStatusApi(id: string, data: ChangeLiteratureStatusInput): Promise<void> {
  return post<void>(`/admin/literature/works/${id}/status`, data)
}

export function changeLiteratureChapterStatusApi(id: string, data: ChangeLiteratureStatusInput): Promise<void> {
  return post<void>(`/admin/literature/chapters/${id}/status`, data)
}
