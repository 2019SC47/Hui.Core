import http from '@/api/http';
import type { PageResult } from '@/types/api';
import type {
  DiskEntryDto,
  DiskRecycleQuery,
  DiskShareDto,
  DiskShareQuery,
  DiskUsageDto,
  PublicDiskShareDto,
} from '@/types/disk';

export async function getEntries(parentId?: string | null): Promise<DiskEntryDto[]> {
  return await http.get<DiskEntryDto[], DiskEntryDto[]>('/v1/disk/entries', {
    params: parentId ? { parentId } : undefined,
  });
}

export async function createFolder(name: string, parentId?: string | null): Promise<string> {
  return await http.post<string, string>('/v1/disk/folders', { name, parentId: parentId || null });
}

export async function uploadFile(file: File, parentId?: string | null): Promise<DiskEntryDto> {
  const form = new FormData();
  form.append('file', file, file.name);
  if (parentId) form.append('parentId', parentId);
  return await http.post<DiskEntryDto, DiskEntryDto>('/v1/disk/files', form);
}

export async function downloadFile(id: string): Promise<Blob> {
  return await http.get<Blob, Blob>(`/v1/disk/files/${id}/content`, { responseType: 'blob' });
}

export async function deleteEntry(id: string): Promise<void> {
  await http.delete<void, void>(`/v1/disk/entries/${id}`);
}

export async function renameEntry(id: string, name: string): Promise<void> {
  await http.put<void, void>(`/v1/disk/entries/${id}/rename`, { name });
}

export async function moveEntry(id: string, parentId?: string | null): Promise<void> {
  await http.put<void, void>(`/v1/disk/entries/${id}/move`, { parentId: parentId ?? null });
}

export async function getRecycleBin(): Promise<DiskEntryDto[]> {
  return await http.get<DiskEntryDto[], DiskEntryDto[]>('/v1/disk/recycle-bin');
}

export async function getRecycleBinPage(params?: DiskRecycleQuery): Promise<PageResult<DiskEntryDto>> {
  return await http.get<PageResult<DiskEntryDto>, PageResult<DiskEntryDto>>('/v1/disk/recycle-bin/page', {
    params,
  });
}

export async function restoreEntry(id: string): Promise<void> {
  await http.post<void, void>(`/v1/disk/recycle-bin/${id}/restore`);
}

export async function permanentlyDelete(id: string): Promise<void> {
  await http.delete<void, void>(`/v1/disk/recycle-bin/${id}`);
}

export async function emptyRecycleBin(): Promise<void> {
  await http.delete<void, void>('/v1/disk/recycle-bin');
}

export async function createShare(entryId: string, expireHours?: number | null): Promise<DiskShareDto> {
  return await http.post<DiskShareDto, DiskShareDto>('/v1/disk/shares', {
    entryId,
    expireHours: expireHours || null,
  });
}

export async function getShares(): Promise<DiskShareDto[]> {
  return await http.get<DiskShareDto[], DiskShareDto[]>('/v1/disk/shares');
}

export async function getSharesPage(params?: DiskShareQuery): Promise<PageResult<DiskShareDto>> {
  return await http.get<PageResult<DiskShareDto>, PageResult<DiskShareDto>>('/v1/disk/shares/page', {
    params,
  });
}

export async function revokeShare(id: string): Promise<void> {
  await http.delete<void, void>(`/v1/disk/shares/${id}`);
}

export async function getUsage(): Promise<DiskUsageDto> {
  return await http.get<DiskUsageDto, DiskUsageDto>('/v1/disk/usage');
}

export async function getPublicShare(token: string, parentId?: string | null): Promise<PublicDiskShareDto> {
  return await http.get<PublicDiskShareDto, PublicDiskShareDto>(`/v1/disk/public/${token}`, {
    params: parentId ? { parentId } : undefined,
    skipAuthRefresh: true,
  });
}

export async function downloadPublicFile(token: string, id: string): Promise<Blob> {
  return await http.get<Blob, Blob>(`/v1/disk/public/${token}/files/${id}/content`, {
    responseType: 'blob',
    skipAuthRefresh: true,
  });
}
