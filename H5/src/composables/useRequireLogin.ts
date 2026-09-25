import { useRouter } from 'vue-router';
import { showToast } from 'vant';

import { useAuthStore } from '@/stores/auth';

/** 匿名可浏览页面上触发写操作时先引导登录，回跳原页面；返回是否可继续 */
export function useRequireLogin() {
  const router = useRouter();
  const auth = useAuthStore();

  return () => {
    if (auth.isLogin) {
      return true;
    }
    showToast('请先登录');
    void router.push({
      name: 'login',
      query: { redirect: router.currentRoute.value.fullPath },
    });
    return false;
  };
}
