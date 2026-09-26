import http from '@/api/http';

/** 对齐 Core/modules/Storage 用户端 Controller（/api/v1/storage），聊天附件走这里上传 */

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

/** 聊天图片 / 文件先传 Storage 拿 contentUrl，再随 Chat 消息发送 */
export async function uploadFile(file: File, isPublic = false): Promise<StorageFileDto> {
  const formData = new FormData();
  formData.append('file', file, file.name);
  formData.append('isPublic', isPublic ? 'true' : 'false');
  return await http.post<StorageFileDto, StorageFileDto>('/v1/storage/files', formData);
}
/** 上传公开图片（博客封面/头像等） */
export async function uploadImage(file: File): Promise<StorageFileDto> {
  return await uploadFile(file, true);
}


/** 大文件（视频等）公开上传：媒体标签带不上 Authorization 头，超时放宽到 10 分钟 */
export async function uploadMedia(file: File, timeoutMs = 10 * 60 * 1000): Promise<StorageFileDto> {
  const formData = new FormData();
  formData.append('file', file, file.name);
  formData.append('isPublic', 'true');
  return await http.post<StorageFileDto, StorageFileDto>('/v1/storage/files', formData, {
    timeout: timeoutMs,
  });
}
