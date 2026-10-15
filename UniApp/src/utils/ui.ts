import { ApiError, StaleApiError } from '@/api/types';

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
  // 会话已切换时丢弃的过期响应：用户早就退出或换号了，再弹上一条请求的失败文案只会造成误导。
  if (error instanceof StaleApiError) {
    return;
  }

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

/** 底部动作面板，返回选项下标；取消或平台不支持时返回 null。 */
export function showActionSheet(itemList: string[]): Promise<number | null> {
  return new Promise((resolve) => {
    uni.showActionSheet({
      itemList,
      success: (result) => resolve(result.tapIndex),
      fail: () => resolve(null),
    });
  });
}

/** 单行输入；取消返回 null，确认返回输入值。平台不支持输入框时退化成普通确认框。 */
export function promptText(title: string, placeholder: string, initial = ''): Promise<string | null> {
  return new Promise((resolve) => {
    uni.showModal({
      title,
      // 可编辑模式下 content 就是输入框初值，重命名这类改已有值的场景不必让用户重打一遍。
      content: initial,
      editable: true,
      placeholderText: placeholder,
      success: (result) => resolve(result.confirm ? result.content ?? '' : null),
      fail: () => resolve(null),
    });
  });
}
