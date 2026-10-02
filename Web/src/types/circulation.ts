export interface OaCirculationQuery {
  status?: string;
  pageIndex?: number;
  pageSize?: number;
}

export interface OaCirculationDto {
  id: string;
  documentId: string;
  revisionId: string;
  title: string;
  documentNo?: string;
  direction: string;
  status: string;
  dueAt?: string;
  receivedAt?: string;
  readAt?: string;
  acknowledgedAt?: string;
  comment?: string;
  content: string;
  versionNo: number;
  createdAt: string;
}

export interface AcknowledgeOaCirculationInput {
  revisionId: string;
  commandId: string;
  comment?: string;
}
