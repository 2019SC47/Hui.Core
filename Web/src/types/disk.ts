export interface DiskEntryDto {
  id: string;
  parentId?: string | null;
  entryType: 'folder' | 'file' | string;
  name: string;
  contentType?: string | null;
  fileSize?: number | null;
  fileHash?: string | null;
  contentUrl?: string | null;
  deletedAt?: string | null;
  createdAt: string;
  updatedAt?: string | null;
}

export interface DiskShareDto {
  id: string;
  entryId: string;
  entryName: string;
  entryType: string;
  token: string;
  shareUrl: string;
  expiresAt?: string | null;
  createdAt: string;
}

export interface DiskUsageDto {
  fileCount: number;
  totalBytes: number;
}

export interface PublicDiskShareDto {
  token: string;
  root: DiskEntryDto;
  entries: DiskEntryDto[];
  expiresAt?: string | null;
}

export interface DiskRecycleQuery {
  pageIndex?: number;
  pageSize?: number;
  keyword?: string;
}

export interface DiskShareQuery {
  pageIndex?: number;
  pageSize?: number;
  keyword?: string;
}
