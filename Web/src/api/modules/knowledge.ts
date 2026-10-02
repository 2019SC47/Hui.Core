import http from '@/api/http';

import type { PageResult } from '@/types/api';
import type {
  CreateOaKnowledgeDocumentInput,
  CreateOaKnowledgeVersionInput,
  OaKnowledgeDocumentDto,
  OaKnowledgeDocumentQuery,
  OaKnowledgeVersionDto,
} from '@/types/knowledge';

/** 对齐 Core/modules/OA 知识库（/api/v1/oa/knowledge-documents） */

export async function getKnowledgeDocuments(
  input: OaKnowledgeDocumentQuery = {},
): Promise<PageResult<OaKnowledgeDocumentDto>> {
  return await http.get<PageResult<OaKnowledgeDocumentDto>, PageResult<OaKnowledgeDocumentDto>>(
    '/v1/oa/knowledge-documents',
    { params: input },
  );
}

export async function getKnowledgeDocument(id: string): Promise<OaKnowledgeDocumentDto> {
  return await http.get<OaKnowledgeDocumentDto, OaKnowledgeDocumentDto>(`/v1/oa/knowledge-documents/${id}`);
}

export async function createKnowledgeDocument(input: CreateOaKnowledgeDocumentInput): Promise<string> {
  return await http.post<string, string>('/v1/oa/knowledge-documents', input);
}

export async function getKnowledgeVersions(
  documentId: string,
  pageIndex = 1,
  pageSize = 20,
): Promise<PageResult<OaKnowledgeVersionDto>> {
  return await http.get<PageResult<OaKnowledgeVersionDto>, PageResult<OaKnowledgeVersionDto>>(
    `/v1/oa/knowledge-documents/${documentId}/versions`,
    { params: { pageIndex, pageSize } },
  );
}

export async function createKnowledgeVersion(
  documentId: string,
  input: CreateOaKnowledgeVersionInput,
): Promise<OaKnowledgeVersionDto> {
  return await http.post<OaKnowledgeVersionDto, OaKnowledgeVersionDto>(
    `/v1/oa/knowledge-documents/${documentId}/versions`,
    input,
  );
}
