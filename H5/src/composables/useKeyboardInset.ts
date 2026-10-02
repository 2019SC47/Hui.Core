import { onBeforeUnmount, onMounted, ref } from 'vue';

/**
 * 软键盘高度探测：iOS 键盘浮在页面上方不改布局视口，用 visualViewport 与窗口的差值推键盘高度；
 * Android resize 模式下视口随键盘收缩、差值为 0，页面自然让位。差值超过阈值才认定是键盘，
 * 避免地址栏收起、浏览器工具条等小抖动误判。
 */
export function useKeyboardInset() {
  const inset = ref(0);
  const viewport = typeof window === 'undefined' ? null : window.visualViewport;

  function update() {
    if (!viewport) {
      inset.value = 0;
      return;
    }
    const hidden = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop);
    inset.value = hidden > 120 ? hidden : 0;
  }

  onMounted(() => {
    if (!viewport) return;
    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);
    update();
  });

  onBeforeUnmount(() => {
    if (!viewport) return;
    viewport.removeEventListener('resize', update);
    viewport.removeEventListener('scroll', update);
  });

  return { inset };
}
