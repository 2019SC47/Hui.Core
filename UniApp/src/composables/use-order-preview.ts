import { ref } from 'vue';
import { previewOrder, type MallOrderPreview, type PreviewOrderItem } from '@/api/mall';

/**
 * 结算试算的状态管理：入参变化防抖合并，并且只允许最后一次请求的结果落地。
 * 步进数量连点时，先发的慢响应必须被丢弃，否则界面会显示上一次的金额。
 */

/** 连续变更之间到实际发请求的等待时间。 */
const PREVIEW_DEBOUNCE_MS = 250;

export type PreviewStatus = 'loading' | 'ready' | 'error';

export function useOrderPreview() {
  const preview = ref<MallOrderPreview | null>(null);
  const status = ref<PreviewStatus>('loading');
  const errorText = ref('');
  /** 入参已变化但结果还没回来：期间金额属于上一轮，禁止提交。 */
  const pending = ref(false);

  let timer: ReturnType<typeof setTimeout> | null = null;
  /** 请求序号：每次真正发起或作废都递增，响应回来时比对不上就丢弃。 */
  let latestToken = 0;
  let currentItems: PreviewOrderItem[] = [];

  function clearTimer(): void {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  }

  async function execute(items: PreviewOrderItem[]): Promise<void> {
    const token = ++latestToken;
    pending.value = true;
    status.value = 'loading';
    errorText.value = '';

    try {
      const result = await previewOrder(items);
      if (token !== latestToken) {
        return;
      }

      preview.value = result;
      status.value = 'ready';
      pending.value = false;
    } catch (error) {
      if (token !== latestToken) {
        return;
      }

      // 金额不可信时清空结果，界面回到错误态，不允许拿上一轮金额下单。
      preview.value = null;
      errorText.value = error instanceof Error && error.message ? error.message : '试算失败，请重试';
      status.value = 'error';
      pending.value = false;
    }
  }

  /** 作废在途与排队中的试算：旧响应回来后序号对不上，不会再写界面。 */
  function discard(): void {
    clearTimer();
    latestToken += 1;
    currentItems = [];
    preview.value = null;
    errorText.value = '';
    status.value = 'loading';
    pending.value = false;
  }

  /** 立即试算；空行集合不发请求（服务端 MinLength 会拒，且用户此时没有可结算的东西）。 */
  function run(items: PreviewOrderItem[]): Promise<void> {
    clearTimer();
    if (!items.length) {
      discard();
      return Promise.resolve();
    }

    currentItems = items;
    return execute(items);
  }

  /** 防抖试算：排队期间就置脏，避免用户拿旧金额点提交。 */
  function schedule(items: PreviewOrderItem[]): void {
    clearTimer();
    if (!items.length) {
      discard();
      return;
    }

    currentItems = items;
    pending.value = true;
    timer = setTimeout(() => {
      timer = null;
      void execute(currentItems);
    }, PREVIEW_DEBOUNCE_MS);
  }

  /** 错误态下的「重新试算」：沿用当前行集合，不再等防抖。 */
  function retry(): Promise<void> {
    return run(currentItems);
  }

  /** 页面卸载时调用，停掉定时器并让在途响应失效。 */
  function stop(): void {
    clearTimer();
    latestToken += 1;
    pending.value = false;
  }

  return { preview, status, errorText, pending, run, schedule, retry, stop };
}
