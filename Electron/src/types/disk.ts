/** 对齐 Core/modules/CloudDisk 用户端 DTO（/api/v1/disk，见 DiskDtos.cs） */

export const DISK_ENTRY_FOLDER = 'folder';
export const DISK_ENTRY_FILE = 'file';

export interface DiskEntryDto {
  id: string;
  parentId: string | null;
  /** folder / file，见 Core DiskEntryTypes */
  entryType: string;
  name: string;
  contentType: string | null;
  fileSize: number | null;
  fileHash: string | null;
  /** 文件下载地址，服务端返回 /api/v1/disk/files/{id}/content */
  contentUrl: string | null;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string | null;
}

export interface DiskEntryQuery {
  pageIndex?: number;
  pageSize?: number;
  parentId?: string | null;
  keyword?: string;
}

export interface CreateDiskFolderInput {
  parentId?: string | null;
  name: string;
}

export interface RenameDiskEntryInput {
  name: string;
}

export interface MoveDiskEntryInput {
  parentId?: string | null;
}

export interface DiskUsageDto {
  fileCount: number;
  totalBytes: number;
  quotaBytes: number;
  remainingBytes: number;
}

export interface CreateDiskShareInput {
  entryId: string;
  expireHours?: number | null;
}

export interface DiskShareDto {
  id: string;
  entryId: string;
  entryName: string;
  entryType: string;
  token: string;
  shareUrl: string;
  expiresAt: string | null;
  createdAt: string;
}
