import { API_PATHS } from '@/config';
import { del, get, post, put } from '@/utils/request';
import { downloadFile, uploadFile } from '@/utils/upload';
import type { PageResult } from '@/api/types';

/** 与服务端 DiskEntryTypes 对应：只有目录和文件两种条目。 */
export const DISK_ENTRY_TYPE = {
  folder: 'folder',
  file: 'file',
} as const;

export type DiskEntryType = (typeof DISK_ENTRY_TYPE)[keyof typeof DISK_ENTRY_TYPE];

/** 服务端只校验「去空格后非空 + 同目录不重名」，长度上限是客户端自限。 */
export const DISK_NAME_MAX_LENGTH = 60;

/** 分享有效期可选小时数，服务端限制 0 < ExpireHours <= 8760。 */
export const DISK_SHARE_EXPIRE_OPTIONS = [
  { label: '1 天', hours: 24 },
  { label: '7 天', hours: 168 },
  { label: '30 天', hours: 720 },
  { label: '永久', hours: 0 },
] as const;

export interface DiskEntry {
  id: string;
  parentId?: string;
  entryType: DiskEntryType;
  name: string;
  contentType?: string;
  fileSize?: number;
  fileHash?: string;
  /** 文件的站内相对下载地址，目录为空。 */
  contentUrl?: string;
  deletedAt?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface DiskUsage {
  fileCount: number;
  totalBytes: number;
  quotaBytes: number;
  remainingBytes: number;
}

export interface DiskShare {
  id: string;
  entryId: string;
  entryName: string;
  entryType: DiskEntryType;
  token: string;
  /**
   * 服务端返回的分享地址指向 `/api/v1/disk/public/{token}` 这个 JSON 接口，收件人打开只能看到 JSON，
   * 所以对外只用 token（提取码）；等 Core 把页面地址与接口地址拆开后再改回直发链接。
   */
  shareUrl: string;
  expiresAt?: string;
  createdAt: string;
}

/**
 * 网盘主列表分页（GET entries/page）。服务端对未加载目录整体按
 * 「目录优先 + 名称」排序（CloudDiskService.GetListPageAsync），客户端不再二次排序，
 * 避免给出「全量已排好」的错觉。未选的 parentId / keyword 必须省略而不是传空串，
 * Core 对 `Guid?` 空串绑定不可靠，空串关键字也会被当成有效过滤值。
 */
export function pageEntries(
  pageIndex: number,
  pageSize: number,
  query?: { parentId?: string; keyword?: string }
): Promise<PageResult<DiskEntry>> {
  const keyword = query?.keyword?.trim();

  return get<PageResult<DiskEntry>>(API_PATHS.disk.entriesPage, {
    pageIndex,
    pageSize,
    parentId: query?.parentId || undefined,
    keyword: keyword || undefined,
  });
}

export function createFolder(name: string, parentId?: string): Promise<string> {
  return post<string>(API_PATHS.disk.folders, { name, parentId: parentId ?? null });
}

export function uploadDiskFile(filePath: string, parentId?: string): Promise<DiskEntry> {
  return uploadFile<DiskEntry>({
    filePath,
    url: API_PATHS.disk.files,
    formData: parentId ? { parentId } : undefined,
  });
}

export function renameEntry(id: string, name: string): Promise<void> {
  return put<void>(API_PATHS.disk.renameEntry(id), { name });
}

/** 移到根目录传 null；把目录移到自己的子孙下会被服务端拒绝。 */
export function moveEntry(id: string, parentId?: string): Promise<void> {
  return put<void>(API_PATHS.disk.moveEntry(id), { parentId: parentId ?? null });
}

export function deleteEntry(id: string): Promise<void> {
  return del<void>(API_PATHS.disk.entry(id));
}

/** 下载到平台临时文件，H5 返回 blob 地址，小程序返回本地路径。 */
export function downloadEntry(entry: DiskEntry): Promise<string> {
  return downloadFile(entry.contentUrl ?? API_PATHS.disk.fileContent(entry.id));
}

/** 回收站服务端只下发「回收根」条目且没有分页契约，维持整表加载；主目录分页不迁移它。 */
export function listRecycleBin(): Promise<DiskEntry[]> {
  return get<DiskEntry[]>(API_PATHS.disk.recycleBin);
}

export function restoreEntry(id: string): Promise<void> {
  return post<void>(API_PATHS.disk.restoreEntry(id));
}

export function permanentlyDeleteEntry(id: string): Promise<void> {
  return del<void>(API_PATHS.disk.recycleEntry(id));
}

export function emptyRecycleBin(): Promise<void> {
  return del<void>(API_PATHS.disk.recycleBin);
}

/** hours 传 0 或 null 表示永久有效。 */
export function createShare(entryId: string, expireHours?: number): Promise<DiskShare> {
  return post<DiskShare>(API_PATHS.disk.shares, {
    entryId,
    expireHours: expireHours && expireHours > 0 ? expireHours : null,
  });
}

export function listShares(): Promise<DiskShare[]> {
  return get<DiskShare[]>(API_PATHS.disk.shares);
}

export function revokeShare(id: string): Promise<void> {
  return del<void>(API_PATHS.disk.share(id));
}

export function getUsage(): Promise<DiskUsage> {
  return get<DiskUsage>(API_PATHS.disk.usage);
}

/** 匿名分享读取：根是目录时 entries 为其直接子项，根是文件时为空数组。 */
export interface PublicDiskShare {
  token: string;
  root: DiskEntry;
  entries: DiskEntry[];
  expiresAt?: string;
}

/** 目录下钻只传 parentId，服务端会校验只能在本分享子树内浏览。 */
export function getPublicShare(token: string, parentId?: string): Promise<PublicDiskShare> {
  return get<PublicDiskShare>(API_PATHS.disk.publicShare(token), { parentId: parentId || undefined });
}

/**
 * 分享文件下载：地址用服务端下发的 contentUrl，且不带 Authorization。
 * 匿名端点带着过期 Token 会被认证中间件判成 401，收件人不需要登录。
 */
export function downloadPublicEntry(entry: DiskEntry): Promise<string> {
  if (!entry.contentUrl) {
    return Promise.reject(new Error('该文件暂不可下载'));
  }

  return downloadFile(entry.contentUrl, { anonymous: true });
}
