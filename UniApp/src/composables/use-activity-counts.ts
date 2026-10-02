import { ref } from 'vue';
import {
  getMyFavoriteCounts,
  getMyHistoryCounts,
  getMyLikeCounts,
  getMyReplyCounts,
  type ActivityCounts,
} from '@/api/recommend';
import { useAuthStore } from '@/stores/auth';

/**
 * 「我的 / 动态」四组活动计数（点赞 / 收藏 / 浏览 / 回复）。
 *
 * 状态放模块级：mine.vue 是 tabBar 页，onShow 每次切回来都会触发，
 * 若每来一次就打一遍网络就成了路由抖动。这里只在第一次进入时拉，之后复用缓存，
 * 退出登录 / 换号时清空，避免把上一个账号的数字显示给当前用户。
 */
const likes = ref<ActivityCounts | null>(null);
const favorites = ref<ActivityCounts | null>(null);
const history = ref<ActivityCounts | null>(null);
const replies = ref<ActivityCounts | null>(null);
const loaded = ref(false);
const loading = ref(false);

function reset(): void {
  likes.value = null;
  favorites.value = null;
  history.value = null;
  replies.value = null;
  loaded.value = false;
}

/**
 * 拉一次全部计数。force=false 时若已加载或正在加载则直接复用，保证一次进入只打一轮。
 * 单个计数失败不影响其余：catch 后置 null，界面按「拿不到就不显示徽章」处理，不显示 0 冒充。
 */
async function loadCounts(force = false): Promise<void> {
  if (!useAuthStore().isLogin) {
    reset();
    return;
  }

  if (loading.value || (loaded.value && !force)) {
    return;
  }

  loading.value = true;
  try {
    const [likeRes, favoriteRes, historyRes, replyRes] = await Promise.allSettled([
      getMyLikeCounts(),
      getMyFavoriteCounts(),
      getMyHistoryCounts(),
      getMyReplyCounts(),
    ]);
    likes.value = likeRes.status === 'fulfilled' ? likeRes.value : null;
    favorites.value = favoriteRes.status === 'fulfilled' ? favoriteRes.value : null;
    history.value = historyRes.status === 'fulfilled' ? historyRes.value : null;
    replies.value = replyRes.status === 'fulfilled' ? replyRes.value : null;
    loaded.value = true;
  } finally {
    loading.value = false;
  }
}

export function useActivityCounts() {
  return { likes, favorites, history, replies, loaded, loading, loadCounts, reset };
}
