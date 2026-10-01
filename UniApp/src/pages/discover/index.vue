<template>
  <view class="discover">
    <view class="notice">
      <view class="hui-icon is-xs notice__icon hui-icon--hot" />
      <text class="notice__text">推荐按你的关注与最近浏览排序，点「不感兴趣」后这类内容不再出现。</text>
    </view>

    <state-block :state="state" :error-text="errorText" @retry="reload">
      <view class="discover__list">
        <view
          v-for="item in items"
          :id="`rec-${item.contentType}-${item.contentId}`"
          :key="`${item.contentType}:${item.contentId}`"
          @tap="trackClick(item)"
        >
          <content-card
            :content-type="item.contentType"
            :content-id="item.contentId"
            :title="item.title"
            :summary="item.summary"
            :cover="item.cover"
            :author-id="item.authorId"
            :author-name="item.authorName"
            :tag-text="item.reason"
            :time-text="timeAgo(item.publishedAt)"
            available
            actionable
            action-text="不感兴趣"
            :acting="hidingId === hideKey(item)"
            @action="hide(item)"
          />
        </view>
        <view v-if="loadingMore" class="discover__hint">加载中…</view>
        <view v-else-if="finished && items.length" class="discover__hint">没有更多推荐了，稍后再来看看</view>
      </view>
    </state-block>
  </view>
</template>

<script setup lang="ts">
import { getCurrentInstance, nextTick, ref, watch } from 'vue';
import { onHide, onLoad, onPullDownRefresh, onReachBottom, onShow, onUnload } from '@dcloudio/uni-app';
import {
  hideItem,
  listHome,
  RECOMMEND_CONTENT_TYPE,
  RECOMMEND_EVENT_TYPE,
  type RecommendItem,
} from '@/api/recommend';
import { flushRecommendEvents, trackRecommendEvent } from '@/composables/use-recommend-events';
import { useCursorList } from '@/composables/use-cursor-list';
import { useUsersStore } from '@/stores/users';
import { requireLogin } from '@/utils/auth-guard';
import { timeAgo } from '@/utils/format';
import { showToast, toastError } from '@/utils/ui';

/** 只有本端有详情页的类型才记行为事件；game 卡片跳不动，不做假埋点。 */
const TRACKABLE_TYPES: string[] = [
  RECOMMEND_CONTENT_TYPE.blog,
  RECOMMEND_CONTENT_TYPE.forum,
  RECOMMEND_CONTENT_TYPE.space,
  RECOMMEND_CONTENT_TYPE.video,
];

const users = useUsersStore();
const instance = getCurrentInstance();

/** 推荐流要登录才有人群与关注数据，游客进来先被守卫送回登录页。 */
const enabled = ref(requireLogin());
const hidingId = ref('');

const { items, state, errorText, loadingMore, finished, load, loadMore, replaceItems } = useCursorList(
  async (cursor) => {
    const feed = await listHome(cursor);

    users.seedAuthors(feed.items);

    return feed;
  }
);

function hideKey(item: RecommendItem): string {
  return `${item.contentType}:${item.contentId}`;
}

function trackable(item: RecommendItem): boolean {
  return TRACKABLE_TYPES.includes(item.contentType);
}

async function reload(): Promise<void> {
  try {
    await load(true);
  } catch {
    /* 错误态已由 state-block 呈现 */
  }
}

async function hide(item: RecommendItem): Promise<void> {
  if (hidingId.value) {
    return;
  }

  hidingId.value = hideKey(item);
  try {
    // hide 端点在服务端内部就记 hide 事件（RecommendService.HideAsync），客户端不再重复上报。
    await hideItem(item.contentType, item.contentId);
    replaceItems(items.value.filter((row) => hideKey(row) !== hideKey(item)));
    showToast('已减少这类推荐', 'success');
  } catch (error) {
    toastError(error, '操作失败');
  } finally {
    hidingId.value = '';
  }
}

function trackClick(item: RecommendItem): void {
  if (!trackable(item)) {
    return;
  }

  trackRecommendEvent({
    contentType: item.contentType,
    contentId: item.contentId,
    eventType: RECOMMEND_EVENT_TYPE.click,
  });
}

/* —— 曝光：长列表只有 IntersectionObserver 一条不刷循环的路，进视口一次记一条 —— */

/** 只声明本页用到的链式方法，避开各端类型定义对 IntersectionObserver 的出入。 */
interface ViewportObserver {
  relativeToViewport(options?: { top?: number; right?: number; bottom?: number; left?: number }): ViewportObserver;
  observe(selector: string, callback: (res: { intersectionRatio?: number }) => void): void;
  disconnect(): void;
}

let exposureObserver: ViewportObserver | null = null;
const armedKeys = new Set<string>();
const exposedKeys = new Set<string>();

function ensureObserver(): ViewportObserver {
  if (!exposureObserver) {
    exposureObserver = uni.createIntersectionObserver(instance?.proxy as never) as unknown as ViewportObserver;
  }

  return exposureObserver;
}

function armExposure(): void {
  nextTick(() => {
    items.value.forEach((item) => {
      if (!trackable(item)) {
        return;
      }

      const key = hideKey(item);
      if (armedKeys.has(key)) {
        return;
      }

      armedKeys.add(key);
      ensureObserver().relativeToViewport({ bottom: 0 }).observe(`#rec-${item.contentType}-${item.contentId}`, (res) => {
        if ((res.intersectionRatio ?? 0) <= 0 || exposedKeys.has(key)) {
          return;
        }

        exposedKeys.add(key);
        trackRecommendEvent({
          contentType: item.contentType,
          contentId: item.contentId,
          eventType: RECOMMEND_EVENT_TYPE.exposure,
        });
      });
    });
  });
}

watch(items, armExposure);

onLoad(() => {
  if (enabled.value) {
    reload();
  }
});

/** 守卫跳转登录是异步的，回到本页时本地状态已翻转，这里按当前登录态决定是否加载。 */
onShow(() => {
  if (!enabled.value && requireLogin()) {
    enabled.value = true;
    reload();
  }
});

onPullDownRefresh(async () => {
  if (enabled.value) {
    await reload();
  }
  uni.stopPullDownRefresh();
});

onReachBottom(() => {
  if (enabled.value) {
    loadMore();
  }
});

/** 离开前把零散事件带走；观察器随页面销毁，避免回调打在已卸载页面。 */
onHide(() => {
  void flushRecommendEvents();
});

onUnload(() => {
  void flushRecommendEvents();
  exposureObserver?.disconnect();
  exposureObserver = null;
  armedKeys.clear();
  exposedKeys.clear();
});
</script>

<style lang="scss" scoped>
.discover {
  padding: $hui-gap-page-x 0;
  min-height: 100vh;
  background: $hui-bg-color-page;

  &__list {
    padding: 0 $hui-gap-page-x;
  }

  &__hint {
    padding: $hui-spacing-base 0;
    font-size: $hui-font-size-sm;
    text-align: center;
    color: $hui-text-color-secondary;
  }
}

.notice {
  display: flex;
  align-items: center;
  margin: 0 $hui-gap-page-x $hui-spacing-base;
  padding: $hui-spacing-sm $hui-spacing-base;
  background: $hui-color-primary-light;
  border-radius: $hui-radius-base;

  &__icon {
    flex-shrink: 0;
    margin-right: $hui-spacing-xs;
  }

  &__text {
    flex: 1;
    font-size: $hui-font-size-xs;
    line-height: $hui-line-height-base;
    color: $hui-color-primary-text;
  }
}
</style>
