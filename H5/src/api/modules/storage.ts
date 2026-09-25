import http from '@/api/http';

export interface StorageFileDto {
  id: string;
  originalName: string;
  storedName: string;
  extension?: string | null;
  contentType?: string | null;
  fileSize: number;
  fileHash?: string | null;
  ftpServerCode: string;
  ftpPath: string;
  isPublic: boolean;
  contentUrl: string;
  createdAt: string;
}

export async function uploadFile(file: File, isPublic = false): Promise<StorageFileDto> {
  const formData = new FormData();
  formData.append('file', file, file.name);
  formData.append('isPublic', isPublic ? 'true' : 'false');

  return await http.post<StorageFileDto, StorageFileDto>('/v1/storage/files', formData);
}

/** 动态图片直接由 img 读取，因此使用公开文件。 */
export async function uploadImage(file: File): Promise<StorageFileDto> {
  return uploadFile(file, true);
}
