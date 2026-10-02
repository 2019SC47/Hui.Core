import type { PageResult } from './api';

export interface OaKnowledgeDocumentQuery {
  keyword?: string;
  projectId?: string;
  status?: string;
  pageIndex?: number;
  pageSize?: number;
}

export interface CreateOaKnowledgeDocumentInput {
  title: string;
  projectId?: string | null;
  visibility?: string;
}

export interface OaKnowledgeVersionDto {
  id: string;
  documentId: string;
  versionNo: number;
  content: string;
  checksum: string;
  versionNote?: string | null;
  createdBy: string;
  createdAt: string;
}

export interface OaKnowledgeDocumentDto {
  id: string;
  projectId?: string | null;
  title: string;
  currentVersionId?: string | null;
  visibility: string;
  status: string;
  revision: number;
  createdBy: string;
  createdAt: string;
  updatedBy?: string | null;
  updatedAt?: string | null;
  currentVersion?: OaKnowledgeVersionDto | null;
}

export interface CreateOaKnowledgeVersionInput {
  expectedRevision: number;
  content: string;
  versionNote?: string | null;
}
