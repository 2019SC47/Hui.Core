import { useRouter } from 'vue-router';

/** 深链直接进入详情页时历史栈为空，无法回退就落回首页 */
export function useNavBack() {
  const router = useRouter();

  return () => {
    const historyState = window.history.state as { back?: string | null } | null;
    if (historyState?.back) {
      router.back();
      return;
    }
    void router.replace({ name: 'home' });
  };
}
