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
  return uploadPublicFile(filePath);
}

/**
 * 播客音频同理：InnerAudioContext / BackgroundAudioManager 发不出带 Token 的请求，
 * 私有文件的 contentUrl 在 StorageController 里会被 401 挡掉，只有公开文件能直接播。
 */
export function uploadPublicFile(filePath: string): Promise<StorageFile> {
  return uploadFile<StorageFile>({ filePath, formData: { isPublic: 'true' } });
}

/**
 * 聊天等协作附件上传成私有文件：读取走 Chat 等模块的受权代理（带 Authorization 的下载请求），
 * 公开文件端点不校验上传者之外的访问者，不能用。
 */
export function uploadPrivateFile(filePath: string): Promise<StorageFile> {
  return uploadFile<StorageFile>({ filePath, formData: { isPublic: 'false' } });
}
