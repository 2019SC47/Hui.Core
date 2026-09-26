import { onScopeDispose, ref, watch } from 'vue';

function pad(value: number): string {
  return value < 10 ? `0${value}` : `${value}`;
}

/** 倒计时文本：超过一小时带小时，否则 mm:ss */
export function formatRemaining(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const hour = Math.floor(total / 3600);
  const minute = Math.floor((total % 3600) / 60);
  const second = total % 60;
  if (hour > 0) {
    return `${hour}:${pad(minute)}:${pad(second)}`;
  }
  return `${pad(minute)}:${pad(second)}`;
}

/**
 * 订单待付款倒计时：到期只回调，状态一律交给服务端 Job 推进，前端绝不本地改状态。
 * deadline 用 getter 传入以跟踪响应式变化（刷新详情后 expireAt 可能变 null）。
 */
export function useCountdown(deadline: () => string | null | undefined, onEnd?: () => void) {
  const remaining = ref('');
  let timer: ReturnType<typeof setInterval> | null = null;

  function stop() {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  }

  function tick() {
    const iso = deadline();
    if (!iso) {
      remaining.value = '';
      stop();
      return;
    }
    const diff = new Date(iso).getTime() - Date.now();
    if (diff <= 0) {
      remaining.value = '';
      stop();
      onEnd?.();
      return;
    }
    remaining.value = formatRemaining(diff);
  }

  function start() {
    tick();
    if (!timer && deadline()) {
      timer = setInterval(tick, 1000);
    }
  }

  watch(deadline, () => {
    stop();
    if (deadline()) {
      start();
    } else {
      remaining.value = '';
    }
  });

  onScopeDispose(stop);

  if (deadline()) {
    start();
  }

  return { remaining, start, stop };
}
