import { get, post } from '@/utils/request'
import type { PagedResult, PagedRequest } from '@/types/api'

// 契约对齐 Core/modules/OA：OaKnowledgeController + OaKnowledgeDtos.cs
// 后端只有 5 条端点：列表、详情、新建文档、版本分页、新增版本。
// 没有更新标题/可见范围、没有删除、没有发布与审批，页面不得臆造这些动作。

export type KnowledgeVisibility = 'TEAM'

export interface KnowledgeDocumentQuery extends PagedRequest {
  projectId?: string
  status?: string
}

export interface KnowledgeVersion {
  id: string
  documentId: string
  versionNo: number
  content: string
  checksum: string
  versionNote?: string | null
  createdBy: string
  createdAt: string
}

export interface KnowledgeDocument {
  id: string
  projectId?: string | null
  title: string
  currentVersionId?: string | null
  visibility: string
  status: string
  revision: number
  createdBy: string
  createdAt: string
  updatedBy?: string | null
  updatedAt?: string | null
  // 只有详情回查带当前版本，列表投影里恒为 null
  currentVersion?: KnowledgeVersion | null
}

export interface CreateKnowledgeDocumentInput {
  projectId?: string | null
  title: string
  visibility: KnowledgeVisibility
}

export interface CreateKnowledgeVersionInput {
  expectedRevision: number
  content: string
  versionNote?: string | null
}

export interface KnowledgeVersionQuery extends PagedRequest {}

export interface OaProjectOption {
  id: string
  code: string
  name: string
  status: string
}

export function getKnowledgeDocumentsApi(
  query: KnowledgeDocumentQuery
): Promise<PagedResult<KnowledgeDocument>> {
  return get('/oa/knowledge-documents', query as unknown as Record<string, unknown>)
}

export function getKnowledgeDocumentApi(id: string): Promise<KnowledgeDocument> {
  return get(`/oa/knowledge-documents/${id}`)
}

export function createKnowledgeDocumentApi(input: CreateKnowledgeDocumentInput): Promise<string> {
  return post('/oa/knowledge-documents', input)
}

export function getKnowledgeVersionsApi(
  id: string,
  query: KnowledgeVersionQuery
): Promise<PagedResult<KnowledgeVersion>> {
  return get(`/oa/knowledge-documents/${id}/versions`, query as unknown as Record<string, unknown>)
}

export function createKnowledgeVersionApi(
  id: string,
  input: CreateKnowledgeVersionInput
): Promise<KnowledgeVersion> {
  return post(`/oa/knowledge-documents/${id}/versions`, input)
}

// 项目候选复用 OaCollaborationController 的 GET api/v1/oa/projects：
// 服务端已按 OaProjectMember 过滤为「本人参与的项目」，与知识文档的项目可见口径一致。
export function getOaProjectOptionsApi(keyword?: string): Promise<PagedResult<OaProjectOption>> {
  return get('/oa/projects', { pageIndex: 1, pageSize: 100, keyword: keyword?.trim() || undefined })
}
