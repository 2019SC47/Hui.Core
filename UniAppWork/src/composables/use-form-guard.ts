import { onBackPress } from '@dcloudio/uni-app';

/**
 * 表单草稿防丢：有未保存修改时拦截返回键，确认后放行。
 * onBackPress 仅 H5 / App 生效，小程序端导航栏返回不触发（该端用户可下拉关闭，
 * 拦截能力有限，属平台限制而非遗漏）。
 */
export function useFormGuard(dirty: () => boolean, message = '当前内容尚未保存，确定离开吗？'): void {
  onBackPress((options) => {
    if (options.from === 'backbutton' && dirty()) {
      uni.showModal({
        title: '未保存',
        content: message,
        confirmText: '离开',
        cancelText: '继续编辑',
        success: (result) => {
          if (result.confirm) {
            uni.navigateBack();
          }
        },
      });
      return true;
    }
    return false;
  });
}

/** 用 JSON 快照对比字段集合，是各表单统一的脏值判定。 */
export function formIsDirty(current: unknown, initial: unknown): boolean {
  return JSON.stringify(current) !== JSON.stringify(initial);
}
