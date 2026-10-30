import http from '@/api/http';
import type { PageResult } from '@/types/api';
import type {
  CreateDownloadInput,
  DownloadCommandResult,
  DownloadTask,
  DownloadTaskDetail,
  DownloadTicket,
} from '@/types/download';

export async function listDownloadTasks(params: {
  status?: string;
  pageIndex?: number;
  pageSize?: number;
}): Promise<PageResult<DownloadTask>> {
  return await http.get<PageResult<DownloadTask>, PageResult<DownloadTask>>('/v1/downloads/tasks', { params });
}

export async function getDownloadTask(id: string): Promise<DownloadTaskDetail> {
  return await http.get<DownloadTaskDetail, DownloadTaskDetail>(`/v1/downloads/tasks/${id}`);
}

export async function createDownloadTask(input: CreateDownloadInput): Promise<DownloadCommandResult> {
  return await http.post<DownloadCommandResult, DownloadCommandResult>('/v1/downloads/tasks', {
    sourceType: input.sourceType,
    sourceId: input.sourceId,
    displayName: input.displayName,
  });
}

export async function cancelDownloadTask(id: string): Promise<DownloadCommandResult> {
  return await http.post<DownloadCommandResult, DownloadCommandResult>(`/v1/downloads/tasks/${id}/cancel`);
}

export async function retryDownloadTask(id: string): Promise<DownloadCommandResult> {
  return await http.post<DownloadCommandResult, DownloadCommandResult>(`/v1/downloads/tasks/${id}/retry`);
}

export async function issueDownloadTicket(id: string): Promise<DownloadTicket> {
  return await http.post<DownloadTicket, DownloadTicket>(`/v1/downloads/tasks/${id}/ticket`);
}

export async function downloadTaskContent(id: string, ticket: string): Promise<Blob> {
  return await http.get<Blob, Blob>(`/v1/downloads/tasks/${id}/content`, {
    params: { ticket },
    responseType: 'blob',
  });
}

export async function readDownloadErrorCode(error: unknown): Promise<string | null> {
  const data = (error as { response?: { data?: unknown } } | null)?.response?.data;
  const record = await readErrorRecord(data);
  const nested = record?.data;
  if (nested && typeof nested === 'object' && typeof (nested as { errorCode?: unknown }).errorCode === 'string') {
    return (nested as { errorCode: string }).errorCode;
  }
  return null;
}

async function readErrorRecord(data: unknown): Promise<{ data?: unknown } | null> {
  if (!data) return null;
  if (typeof Blob !== 'undefined' && data instanceof Blob) {
    try {
      return JSON.parse(await data.text()) as { data?: unknown };
    } catch {
      return null;
    }
  }
  if (typeof data === 'object') return data as { data?: unknown };
  return null;
}
