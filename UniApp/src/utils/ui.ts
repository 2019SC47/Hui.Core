import { ApiError } from '@/api/types';

export function showLoading(title = '加载中...'): void {
  uni.showLoading({ title, mask: true });
}

export function hideLoading(): void {
  uni.hideLoading();
}

export function showToast(title: string, icon: 'none' | 'success' | 'error' = 'none'): void {
  uni.showToast({ title, icon, duration: 2000 });
}

/** 后端返回的 traceId 用于让服务端按日志定位，客户端只落控制台。 */
export function toastError(error: unknown, fallback = '操作失败，请稍后重试'): void {
  if (error instanceof ApiError) {
    if (error.traceId) {
      console.warn(`[API ${error.status}] traceId=${error.traceId}`, error.message);
    }

    showToast(error.message);
    return;
  }

  console.warn('[Request Error]', error);
  showToast(fallback);
}

export function showConfirm(content: string, title = '提示'): Promise<boolean> {
  return new Promise((resolve) => {
    uni.showModal({
      title,
      content,
      success: (result) => resolve(result.confirm),
      fail: () => resolve(false),
    });
  });
}
