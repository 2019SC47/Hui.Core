import { API_BASE_URL, API_PATHS, REQUEST_TIMEOUT } from '@/config';
import { ApiError, type AbpErrorResult, type ApiResponse, type ProblemDetails } from '@/api/types';
import { getAccessToken } from '@/utils/token';

export interface UploadOptions {
  filePath: string;
  /** 表单字段名，需与后端接收参数名一致。 */
  name?: string;
  url?: string;
  formData?: Record<string, string>;
}

function resolveUrl(url: string): string {
  return /^https?:\/\//i.test(url) ? url : `${API_BASE_URL}${url}`;
}

function parseBody(raw: string | Record<string, unknown>): unknown {
  if (typeof raw !== 'string') {
    return raw;
  }

  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

/** 上传走 multipart，响应同样是 Core 返回的 DTO，这里只负责传输与错误转换。 */
export function uploadFile<T>(options: UploadOptions): Promise<T> {
  const header: Record<string, string> = {};
  const accessToken = getAccessToken();
  if (accessToken) {
    header.Authorization = `Bearer ${accessToken}`;
  }

  return new Promise<T>((resolve, reject) => {
    uni.uploadFile({
      url: resolveUrl(options.url ?? API_PATHS.storage.files),
      filePath: options.filePath,
      name: options.name ?? 'file',
      formData: options.formData,
      header,
      timeout: REQUEST_TIMEOUT,
      success: (response) => {
        const body = parseBody(response.data);

        if (response.statusCode >= 200 && response.statusCode < 300) {
          if (body && typeof body === 'object' && 'success' in body && 'code' in body && 'data' in body) {
            resolve((body as ApiResponse<T>).data);
          } else {
            resolve(body as T);
          }
          return;
        }

        const problem = body as (ProblemDetails & AbpErrorResult & Partial<ApiResponse<unknown>>) | null;
        reject(
          new ApiError(
            response.statusCode,
            problem?.msg || problem?.error?.message || problem?.detail || `上传失败（HTTP ${response.statusCode}）`,
            problem?.code ?? problem?.error?.code,
            problem?.traceId
          )
        );
      },
      fail: (error) => {
        reject(new ApiError(0, error.errMsg || '上传失败'));
      },
    });
  });
}

export function chooseImage(count = 1): Promise<string[]> {
  return new Promise((resolve, reject) => {
    uni.chooseImage({
      count,
      sizeType: ['compressed'],
      success: (response) => {
        resolve(response.tempFilePaths as unknown as string[]);
      },
      fail: (error) => {
        reject(new ApiError(0, error.errMsg || '选择图片失败'));
      },
    });
  });
}

/**
 * 返回平台临时文件路径，下载链接同样需要走后端签发的地址。
 * anonymous 用于公开分享这类不需要身份的地址：带上过期 Token 反而会被判 401。
 */
export function downloadFile(url: string, options?: { anonymous?: boolean }): Promise<string> {
  const accessToken = options?.anonymous ? '' : getAccessToken();

  return new Promise((resolve, reject) => {
    uni.downloadFile({
      url: resolveUrl(url),
      timeout: REQUEST_TIMEOUT,
      header: accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined,
      success: (response) => {
        // 平台把状态码与落盘结果分开返回，两者都通过才认为拿到了文件。
        if (response.statusCode >= 200 && response.statusCode < 300 && response.tempFilePath) {
          resolve(response.tempFilePath);
          return;
        }

        reject(new ApiError(response.statusCode, `下载失败（HTTP ${response.statusCode}）`));
      },
      fail: (error) => {
        reject(new ApiError(0, error.errMsg || '下载失败'));
      },
    });
  });
}
