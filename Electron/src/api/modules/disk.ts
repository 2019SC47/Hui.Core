import http from '@/api/http';

import type { PageResult } from '@/types/api';
import type {
  CreateDiskFolderInput,
  CreateDiskShareInput,
  DiskEntryDto,
  DiskEntryQuery,
  DiskShareDto,
  DiskUsageDto,
  MoveDiskEntryInput,
  RenameDiskEntryInput,
} from '@/types/disk';

/** 对齐 Core/modules/CloudDisk 用户端 Controller（/api/v1/disk） */

export async function getEntries(parentId: string | null): Promise<DiskEntryDto[]> {
  return await http.get<DiskEntryDto[], DiskEntryDto[]>('/v1/disk/entries', {
    params: parentId ? { parentId } : {},
  });
}

/** 关键词检索走分页端点，服务端按当前用户全库匹配 */
export async function searchEntries(input: DiskEntryQuery): Promise<PageResult<DiskEntryDto>> {
  return await http.get<PageResult<DiskEntryDto>, PageResult<DiskEntryDto>>('/v1/disk/entries/page', {
    params: input,
  });
}

export async function createFolder(input: CreateDiskFolderInput): Promise<string> {
  return await http.post<string, string>('/v1/disk/folders', input);
}

export interface UploadFileOptions {
  /** 取消上传 */
  signal?: AbortSignal;
  /** 上传进度百分比 0~100 */
  onProgress?: (percent: number) => void;
}

export async function uploadFile(
  file: File,
  parentId: string | null,
  options: UploadFileOptions = {},
): Promise<DiskEntryDto> {
  const formData = new FormData();
  formData.append('file', file, file.name);
  if (parentId) {
    formData.append('parentId', parentId);
  }
  return await http.post<DiskEntryDto, DiskEntryDto>('/v1/disk/files', formData, {
    timeout: 10 * 60 * 1000,
    signal: options.signal,
    onUploadProgress: (event) => {
      if (!options.onProgress || !event.total) {
        return;
      }
      options.onProgress(Math.min(100, Math.round((event.loaded / event.total) * 100)));
    },
  });
}

export async function renameEntry(id: string, input: RenameDiskEntryInput): Promise<void> {
  await http.put<void, void>(`/v1/disk/entries/${id}/rename`, input);
}

export async function moveEntry(id: string, input: MoveDiskEntryInput): Promise<void> {
  await http.put<void, void>(`/v1/disk/entries/${id}/move`, input);
}

/** 目录递归进回收站，回收站内的条目再删才是彻底删除 */
export async function deleteEntry(id: string): Promise<void> {
  await http.delete<void, void>(`/v1/disk/entries/${id}`);
}

export async function getRecycleBin(): Promise<DiskEntryDto[]> {
  return await http.get<DiskEntryDto[], DiskEntryDto[]>('/v1/disk/recycle-bin');
}

export async function restoreEntry(id: string): Promise<void> {
  await http.post<void, void>(`/v1/disk/recycle-bin/${id}/restore`);
}

export async function permanentlyDeleteEntry(id: string): Promise<void> {
  await http.delete<void, void>(`/v1/disk/recycle-bin/${id}`);
}

export async function emptyRecycleBin(): Promise<void> {
  await http.delete<void, void>('/v1/disk/recycle-bin');
}

export async function createShare(input: CreateDiskShareInput): Promise<DiskShareDto> {
  return await http.post<DiskShareDto, DiskShareDto>('/v1/disk/shares', input);
}

export async function getShares(): Promise<DiskShareDto[]> {
  return await http.get<DiskShareDto[], DiskShareDto[]>('/v1/disk/shares');
}

export async function revokeShare(id: string): Promise<void> {
  await http.delete<void, void>(`/v1/disk/shares/${id}`);
}

export async function getUsage(): Promise<DiskUsageDto> {
  return await http.get<DiskUsageDto, DiskUsageDto>('/v1/disk/usage');
}
