import http from '@/api/http';

import type { PageResult } from '@/types/api';
import { publicShareContentPath } from '@/utils/disk';

/** 对齐 Core/modules/CloudDisk 用户端 Controller（/api/v1/disk），全部需要登录 */

/** 与服务端 DiskEntryTypes 对应：只有目录和文件两种条目 */
export const DISK_ENTRY_TYPE = {
  folder: 'folder',
  file: 'file',
} as const;

export type DiskEntryType = (typeof DISK_ENTRY_TYPE)[keyof typeof DISK_ENTRY_TYPE];

/** 服务端只校验「去空格后非空 + 同目录不重名」，长度上限是客户端自限 */
export const DISK_NAME_MAX_LENGTH = 60;

/** 分享有效期选项，服务端限制 0 < ExpireHours <= 8760；0 表示永久 */
export const DISK_SHARE_EXPIRE_OPTIONS = [
  { label: '1 天', hours: 24 },
  { label: '7 天', hours: 168 },
  { label: '30 天', hours: 720 },
  { label: '永久有效', hours: 0 },
] as const;

export interface DiskEntryDto {
  id: string;
  parentId: string | null;
  entryType: DiskEntryType;
  name: string;
  contentType: string | null;
  fileSize: number | null;
  fileHash: string | null;
  /** 文件的站内相对下载地址，目录为 null */
  contentUrl: string | null;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string | null;
}

export interface DiskUsageDto {
  fileCount: number;
  totalBytes: number;
  quotaBytes: number;
  remainingBytes: number;
}

export interface DiskShareDto {
  id: string;
  entryId: string;
  entryName: string;
  entryType: DiskEntryType;
  token: string;
  /** Core 配置了 cloud_disk.public_base_url 才是绝对地址，否则是站内相对路径 */
  shareUrl: string;
  expiresAt: string | null;
  createdAt: string;
}

/**
 * 网盘主列表分页（GET entries/page）。服务端固定「目录倒序优先 → 名称 → Id」排序
 * （CloudDiskService.GetListPageAsync），客户端不再二次排序。
 * 未选的 parentId / keyword 必须省略而不是传空串：空串会被 Core 当成有效过滤值。
 */
export async function pageEntries(
  pageIndex: number,
  pageSize: number,
  query?: { parentId?: string; keyword?: string },
): Promise<PageResult<DiskEntryDto>> {
  const keyword = query?.keyword?.trim();
  return await http.get<PageResult<DiskEntryDto>, PageResult<DiskEntryDto>>('/v1/disk/entries/page', {
    params: {
      pageIndex,
      pageSize,
      parentId: query?.parentId || undefined,
      keyword: keyword || undefined,
    },
  });
}

/** 不分页的裸数组端点；只给移动目录选择器这类「当前层目录」场景用，主列表一律走分页 */
export async function listEntries(parentId?: string): Promise<DiskEntryDto[]> {
  return await http.get<DiskEntryDto[], DiskEntryDto[]>('/v1/disk/entries', {
    params: { parentId: parentId || undefined },
  });
}

/** 成功返回新目录的裸 GUID */
export async function createFolder(name: string, parentId?: string): Promise<string> {
  return await http.post<string, string>('/v1/disk/folders', { name, parentId: parentId ?? null });
}

/** multipart 字段名以 Controller 形参为准：file + 可选 parentId；大文件放宽超时 */
export async function uploadFile(file: File, parentId?: string): Promise<DiskEntryDto> {
  const formData = new FormData();
  formData.append('file', file, file.name);
  if (parentId) {
    formData.append('parentId', parentId);
  }
  return await http.post<DiskEntryDto, DiskEntryDto>('/v1/disk/files', formData, {
    timeout: 10 * 60 * 1000,
  });
}

/** 下载走带 Authorization 的 axios 拿 blob，<img>/<a> 直接跳转会被 401 拦下 */
export async function downloadFile(entry: DiskEntryDto): Promise<void> {
  const blob = await http.get<Blob, Blob>(`/v1/disk/files/${entry.id}/content`, {
    responseType: 'blob',
    timeout: 10 * 60 * 1000,
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = entry.name;
  link.click();
  URL.revokeObjectURL(url);
}

/** 以下三个写操作 Core 返回 200 + ApiResponse（data 为 null），响应体没有可消费的字段 */
export async function renameEntry(id: string, name: string): Promise<void> {
  await http.put<void, void>(`/v1/disk/entries/${id}/rename`, { name });
}

/** 移到根目录传 null；把目录移到自己的子孙下会被服务端拒绝 */
export async function moveEntry(id: string, parentId?: string): Promise<void> {
  await http.put<void, void>(`/v1/disk/entries/${id}/move`, { parentId: parentId ?? null });
}

/** 删除即软删进回收站，与彻底删除是两个端点 */
export async function deleteEntry(id: string): Promise<void> {
  await http.delete<void, void>(`/v1/disk/entries/${id}`);
}

/** 回收站 Core 没有分页契约，整表加载 */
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

/** expireHours 传 0 或省略表示永久有效 */
export async function createShare(entryId: string, expireHours?: number): Promise<DiskShareDto> {
  return await http.post<DiskShareDto, DiskShareDto>('/v1/disk/shares', {
    entryId,
    expireHours: expireHours && expireHours > 0 ? expireHours : null,
  });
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

/** 匿名分享读取的返回：根是目录时 entries 为其直接子项，根是文件时 entries 为空 */
export interface PublicDiskShareDto {
  token: string;
  root: DiskEntryDto;
  entries: DiskEntryDto[];
  expiresAt: string | null;
}

/**
 * 匿名读取分享（/api/v1/disk/public/{token}）。根是目录时按 parentId 逐层下钻，
 * 服务端 IsWithinShare 会把浏览范围限制在本分享子树内，越界由服务端拒绝。
 */
export async function getPublicShare(token: string, parentId?: string): Promise<PublicDiskShareDto> {
  return await http.get<PublicDiskShareDto, PublicDiskShareDto>(
    `/v1/disk/public/${encodeURIComponent(token)}`,
    { params: { parentId: parentId || undefined } },
  );
}

/** 匿名下载分享文件：路径取自 DTO 的 contentUrl，剥掉 /api 后复用 http 的 baseURL */
export async function downloadSharedFile(entry: DiskEntryDto): Promise<void> {
  const path = publicShareContentPath(entry);
  if (!path) {
    throw new Error('缺少下载地址');
  }
  const blob = await http.get<Blob, Blob>(path, {
    responseType: 'blob',
    timeout: 10 * 60 * 1000,
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = entry.name;
  link.click();
  URL.revokeObjectURL(url);
}
