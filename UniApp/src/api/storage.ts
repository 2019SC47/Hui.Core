import { API_PATHS } from '@/config';
import { uploadFile } from '@/utils/upload';

export interface StorageFile {
  id: string;
  originalName: string;
  storedName: string;
  extension?: string;
  contentType?: string;
  fileSize: number;
  fileHash?: string;
  ftpServerCode: string;
  ftpPath: string;
  isPublic: boolean;
  /** 站内相对地址，交给 toFileUrl 补成绝对地址后展示。 */
  contentUrl: string;
  createdAt: string;
}

/**
 * 图片最终由 image 组件直接请求 contentUrl，小程序与 H5 都没法给图片请求带 Authorization，
 * 所以展示用图片一律上传成公开文件；私有文件只能在自带 Token 的请求里下载。
 */
export function uploadImage(filePath: string): Promise<StorageFile> {
  return uploadFile<StorageFile>({ filePath, formData: { isPublic: 'true' } });
}
