<template>
  <view class="discover">
    <view class="hui-cover discover__cover">
      <view class="hui-cover__row">
        <text class="hui-cover__title">首页</text>
        <view class="discover__cover-side">
          <text v-if="loadedCount" class="discover__cover-count">{{ loadedCount }} 条推荐</text>
          <view class="discover__bell" hover-class="hui-press-dark" @tap="openNotifications">
            <view class="hui-icon is-sm hui-icon--bell is-inverse" />
            <view v-if="unreadDot" class="discover__bell-dot" />
          </view>
        </view>
      </view>
    </view>

    <view class="discover__body">
      <view class="hui-tile-grid discover__tiles">
        <view
          v-for="entry in entries"
          :key="entry.key"
          class="hui-tile"
          hover-class="hui-press"
          @tap="goEntry(entry)"
        >
          <view class="hui-magnet">
            <view :class="['hui-icon', `hui-icon--primary-${entry.icon}`]" />
          </view>
          <text class="hui-tile__label">{{ entry.label }}</text>
        </view>
      </view>

      <view class="notice">
        <view class="hui-icon is-xs notice__icon hui-icon--hot" />
        <text class="notice__text">推荐按你的关注与最近浏览排序，点「不感兴趣」后这类内容不再出现。</text>
      </view>

      <view v-if="!auth.isLogin" class="notice notice--link" hover-class="hui-press" @tap="goLogin">
        <view class="hui-icon is-xs notice__icon hui-icon--user" />
        <text class="notice__text">登录后可屏蔽不感兴趣内容，推荐更贴合你的兴趣。</text>
      </view>

      <view class="section-head">
        <text class="section-head__title">推荐动态</text>
        <text v-if="loadedCount" class="section-head__count">{{ loadedCount }} 条</text>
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
  </view>
</template>

<script setup lang="ts">
import { computed, getCurrentInstance, nextTick, ref, watch } from 'vue';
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
import { useNotificationBadge } from '@/composables/use-notification-badge';
import { HOME_ENTRIES, type HomeEntry } from '@/utils/home-entries';
import { useAuthStore } from '@/stores/auth';
import { useUsersStore } from '@/stores/users';
import { requireLogin } from '@/utils/auth-guard';
import { LOGIN_PAGE, navigateTo, switchTab } from '@/utils/navigate';
import { timeAgo } from '@/utils/format';
import { showToast, toastError } from '@/utils/ui';

/** 只有本端有详情页的类型才记行为事件；game 卡片跳不动，不做假埋点。 */
const TRACKABLE_TYPES: string[] = [
  RECOMMEND_CONTENT_TYPE.blog,
  RECOMMEND_CONTENT_TYPE.forum,
  RECOMMEND_CONTENT_TYPE.space,
  RECOMMEND_CONTENT_TYPE.video,
];

const auth = useAuthStore();
const users = useUsersStore();
const instance = getCurrentInstance();

/**
 * 本页是 tabBar 首页，游客也必须能看：Core 的 GET /api/v1/recommend/home
 * （RecommendController.GetHomeAsync）没有 [Authorize]，userId 走可空的 TryGetUserId，
 * RecommendService.GetHomeAsync 对 null userId 返回通用推荐流，因此匿名直接展示。
 * 需要登录的只有个人化动作：hide 端点 [Authorize]，events 端点 [Authorize]（游客在埋点队列已静默丢弃）。
 */
const hidingId = ref('');

/** 登录态变化后推荐人群不同，回本页时按上次加载时的登录态决定是否重拉。 */
let loadedWhileLogin = false;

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
  loadedWhileLogin = auth.isLogin;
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

  // hide 端点 [Authorize]（RecommendController.HideAsync），游客先引导登录再屏蔽。
  if (!requireLogin()) {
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

/** 首页宫格入口：只列 pages.json 里真实存在的页面，tab 页用 switchTab，其余 navigateTo。 */
const entries = HOME_ENTRIES;
const { unreadCount, refreshBadge } = useNotificationBadge();

/** 推荐流是游标分页、没有 totalCount，页面能确定知道的只有已加载条数。 */
const loadedCount = computed(() => items.value.length);
const unreadDot = computed(() => Boolean(unreadCount.value));

function goEntry(entry: HomeEntry): void {
  if (entry.tab) {
    switchTab(entry.path);
    return;
  }

  navigateTo(entry.path);
}

/** 首页匿名可浏览：未登录点铃铛先引导登录，而不是进通知页再被路由弹回。 */
function openNotifications(): void {
  if (!requireLogin()) {
    return;
  }

  navigateTo('/pages/notification/index');
}

function goLogin(): void {
  navigateTo(`${LOGIN_PAGE}?redirect=${encodeURIComponent('/pages/discover/index')}`);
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
  void reload();
});

/** 登录态在别的 tab 变化后回本页要重拉：游客与登录用户的推荐人群不同。 */
onShow(() => {
  if (auth.isLogin !== loadedWhileLogin) {
    void reload();
  }

  void refreshBadge();
});

onPullDownRefresh(async () => {
  await reload();
  uni.stopPullDownRefresh();
});

onReachBottom(() => {
  loadMore();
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
  min-height: 100vh;
  padding-bottom: $hui-spacing-md;
  background: $hui-bg-color-page;

  /* 封面带下沿留白交给宫格上提压住，正文自身不再压盖 */
  &__cover {
    padding-top: $hui-spacing-md;
  }

  &__cover-side {
    display: flex;
    align-items: center;
  }

  &__cover-count {
    margin-right: $hui-spacing-sm;
    font-size: $hui-font-size-xs;
    color: rgba(255, 255, 255, 0.82);
  }

  &__bell {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    min-width: $hui-tap-height;
    min-height: 64rpx;
  }

  &__bell-dot {
    position: absolute;
    top: 12rpx;
    right: 14rpx;
    width: 14rpx;
    height: 14rpx;
    background: $hui-text-color-inverse;
    border-radius: 50%;
  }

  &__body {
    padding: 0 $hui-gap-page-x;
  }

  /* 宫格卡片上提压住封面下沿，成为首个内容面板 */
  &__tiles {
    position: relative;
    z-index: 1;
    margin-top: -48rpx;
    margin-bottom: $hui-spacing-base;
  }

  &__list {
    padding: 0;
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
  margin-bottom: $hui-spacing-base;
  padding: $hui-spacing-sm $hui-spacing-base;
  background: $hui-color-primary-light;
  border-radius: $hui-radius-base;

  &__icon {
    flex-shrink: 0;
    margin-right: $hui-spacing-xs;
  }

  &__text {
    flex: 1;
    min-width: 0;
    font-size: $hui-font-size-xs;
    line-height: $hui-line-height-base;
    color: $hui-color-primary-text;
  }
}

.section-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin: $hui-spacing-base 0 $hui-spacing-sm;

  &__title {
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-semibold;
    line-height: 48rpx;
    color: $hui-text-color;
  }

  &__count {
    font-size: $hui-font-size-xs;
    color: $hui-text-color-placeholder;
  }
}
</style>
