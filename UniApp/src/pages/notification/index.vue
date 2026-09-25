<template>
  <view class="notice">
    <view class="band">
      <view class="band__head">
        <text class="band__title hui-ellipsis">通知中心</text>
        <view
          class="band__action"
          :class="{ 'band__action--muted': noUnread, 'band__action--busy': clearing }"
          hover-class="hui-press-dark"
          @tap="readAll"
        >
          {{ clearing ? '处理中…' : '全部已读' }}
        </view>
      </view>
      <text class="band__sub">{{ unreadSummary }}</text>
    </view>

    <view class="filter">
      <view class="filter__row">
        <view
          v-for="option in READ_OPTIONS"
          :key="option.value"
          class="filter__chip hui-chip is-pill"
          :class="{ 'is-on': readFilter === option.value }"
          hover-class="hui-press"
          @tap="pickRead(option.value)"
        >
          {{ option.label }}
        </view>
      </view>

      <scroll-view class="filter__types" scroll-x :show-scrollbar="false">
        <view class="filter__types-inner">
          <view
            v-for="option in TYPE_OPTIONS"
            :key="option.value"
            class="filter__chip hui-chip is-pill"
            :class="{ 'is-on': typeFilter === option.value }"
            hover-class="hui-press"
            @tap="pickType(option.value)"
          >
            {{ option.label }}
          </view>
        </view>
      </scroll-view>
    </view>

    <state-block
      :state="state"
      :error-text="errorText"
      :empty-text="emptyText"
      :empty-hint="emptyHint"
      @retry="reload"
    >
      <view class="notice__card">
        <view
          v-for="item in items"
          :key="item.id"
          class="row hui-row-line"
          :hover-class="pressClass(item)"
          @tap="open(item)"
        >
          <view class="row__icon" :class="{ 'row__icon--unread': !item.isRead }">
            <view class="hui-icon is-md" :class="iconOf(item.type)" />
          </view>
          <view class="row__main">
            <view class="row__head">
              <text class="row__title hui-ellipsis">{{ item.title }}</text>
              <view v-if="!item.isRead" class="row__dot" />
            </view>
            <text v-if="item.content" class="row__content hui-clamp-2">{{ item.content }}</text>
            <view class="row__meta">
              <text v-if="item.actorUserId" class="row__actor hui-ellipsis">{{ users.nameOf(item.actorUserId) }}</text>
              <text class="row__time">{{ timeAgo(item.createdAt) }}</text>
            </view>
          </view>
          <view v-if="routeOf(item)" class="hui-icon is-sm row__arrow hui-icon--chevron-right" />
        </view>

        <view v-if="loadingMore" class="notice__hint">加载中…</view>
        <view v-else-if="finished && items.length" class="notice__hint">没有更多了</view>
      </view>
    </state-block>
  </view>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { onPullDownRefresh, onReachBottom, onShow } from '@dcloudio/uni-app';
import {
  NOTIFICATION_BIZ_TYPE,
  NOTIFICATION_TYPE,
  listNotifications,
  markAllRead,
  markRead,
  type Notification,
} from '@/api/notification';
import { useNotificationBadge } from '@/composables/use-notification-badge';
import { usePagedList } from '@/composables/use-paged-list';
import { useUsersStore } from '@/stores/users';
import { currentUserId, requireLogin } from '@/utils/auth-guard';
import { navigateTo } from '@/utils/navigate';
import { timeAgo } from '@/utils/format';
import { showConfirm, showToast, toastError } from '@/utils/ui';

type ReadFilter = 'all' | 'unread';

const READ_OPTIONS: Array<{ value: ReadFilter; label: string }> = [
  { value: 'all', label: '全部' },
  { value: 'unread', label: '未读' },
];

/** 服务端 type 只接受单值，所以一个筛选项对应一个类型，不做「赞和评论」这类合并。 */
const TYPE_OPTIONS: Array<{ value: string; label: string }> = [
  { value: '', label: '全部类型' },
  { value: NOTIFICATION_TYPE.like, label: '点赞' },
  { value: NOTIFICATION_TYPE.comment, label: '评论' },
  { value: NOTIFICATION_TYPE.reply, label: '回复' },
  { value: NOTIFICATION_TYPE.follow, label: '关注' },
  { value: NOTIFICATION_TYPE.friendRequest, label: '好友申请' },
  { value: NOTIFICATION_TYPE.system, label: '系统' },
];

const TYPE_ICONS: Record<string, string> = {
  [NOTIFICATION_TYPE.like]: 'hui-icon--like',
  [NOTIFICATION_TYPE.comment]: 'hui-icon--comment',
  [NOTIFICATION_TYPE.reply]: 'hui-icon--comment',
  [NOTIFICATION_TYPE.follow]: 'hui-icon--user-add',
  [NOTIFICATION_TYPE.friendRequest]: 'hui-icon--users',
  [NOTIFICATION_TYPE.system]: 'hui-icon--bell',
};

/** 跳转表按 bizType 建；表里没有的 bizType 一律视为不可跳转，不做假跳转。 */
const BIZ_ROUTES: Record<string, (bizId: string) => string> = {
  [NOTIFICATION_BIZ_TYPE.blog]: (bizId) => `/pages/blog/detail?id=${bizId}`,
  [NOTIFICATION_BIZ_TYPE.forumTopic]: (bizId) => `/pages/forum/detail?id=${bizId}`,
  [NOTIFICATION_BIZ_TYPE.spacePost]: (bizId) => `/pages/space/detail?id=${bizId}`,
  [NOTIFICATION_BIZ_TYPE.user]: (bizId) => `/pages/space/user?userId=${bizId}`,
  [NOTIFICATION_BIZ_TYPE.friendRequest]: () => '/pages/social/requests',
};

const users = useUsersStore();
const { unreadCount, unreadKnown, refreshBadge } = useNotificationBadge();

const readFilter = ref<ReadFilter>('all');
const typeFilter = ref('');
const clearing = ref(false);

const { items, state, errorText, loadingMore, finished, load, loadMore, replaceItems } = usePagedList(
  (pageIndex, pageSize) =>
    listNotifications({
      pageIndex,
      pageSize,
      isRead: readFilter.value === 'unread' ? false : undefined,
      type: typeFilter.value || undefined,
    })
);

watch(items, (list) => users.ensure(list.map((item) => item.actorUserId)), { immediate: true });

const noUnread = computed(() => unreadKnown.value && !unreadCount.value);

const unreadSummary = computed(() => {
  if (!unreadKnown.value) {
    return '未读数量暂未获取，下拉可重试';
  }

  const count = unreadCount.value ?? 0;

  return count ? `${count} 条未读` : '通知都已读过';
});

const activeTypeLabel = computed(
  () => TYPE_OPTIONS.find((option) => option.value === typeFilter.value)?.label ?? ''
);

const emptyText = computed(() => {
  if (readFilter.value === 'unread') {
    return '没有未读通知';
  }

  return typeFilter.value ? `还没有${activeTypeLabel.value}通知` : '还没有收到通知';
});

const emptyHint = computed(() => {
  if (readFilter.value === 'unread') {
    return '切回「全部」可以回看已读的通知';
  }

  return typeFilter.value
    ? '换个类型看看，或点上方「全部类型」'
    : '收到点赞、评论、关注时会出现在这里，也可以先去动态和论坛逛逛';
});

async function reload(): Promise<void> {
  await load(true).catch(() => undefined);
}

function pickRead(value: ReadFilter): void {
  if (readFilter.value === value) {
    return;
  }

  readFilter.value = value;
  void reload();
}

function pickType(value: string): void {
  if (typeFilter.value === value) {
    return;
  }

  typeFilter.value = value;
  void reload();
}

function iconOf(type: string): string {
  return TYPE_ICONS[type] ?? 'hui-icon--bell';
}

function routeOf(item: Notification): string {
  if (!item.bizType || !item.bizId) {
    return '';
  }

  const buildRoute = BIZ_ROUTES[item.bizType];

  return buildRoute ? buildRoute(item.bizId) : '';
}

/** 已读且无处可去的行不响应点击，就不该有按下反馈。 */
function pressClass(item: Notification): string {
  return !item.isRead || routeOf(item) ? 'hui-press' : '';
}

async function markAsRead(item: Notification): Promise<void> {
  item.isRead = true;
  try {
    await markRead(item.id);

    if (readFilter.value === 'unread') {
      replaceItems(items.value.filter((row) => row.id !== item.id));
    }
  } catch (error) {
    item.isRead = false;
    toastError(error, '标记已读失败');
  } finally {
    // 未读数在请求结束后才准，提前刷新会拿回标记前的旧值。
    void refreshBadge();
  }
}

function open(item: Notification): void {
  if (!item.isRead) {
    void markAsRead(item);
  }

  const target = routeOf(item);
  if (target) {
    navigateTo(target);
  }
}

async function readAll(): Promise<void> {
  if (clearing.value) {
    return;
  }

  if (noUnread.value) {
    showToast('已经全部读过了');
    return;
  }

  const accepted = await showConfirm(
    '会清掉你所有的未读通知，不只是当前筛选出来的这些。',
    '全部标记为已读'
  );
  if (!accepted) {
    return;
  }

  clearing.value = true;
  try {
    await markAllRead();
    await reload();
    showToast('已全部标记为已读', 'success');
  } catch (error) {
    toastError(error, '操作失败');
  } finally {
    clearing.value = false;
    void refreshBadge();
  }
}

let loginChecked = false;

onShow(() => {
  if (!loginChecked) {
    loginChecked = true;

    if (!requireLogin()) {
      return;
    }
  }

  if (currentUserId()) {
    void reload();
    void refreshBadge();
  }
});

onPullDownRefresh(async () => {
  await reload();
  void refreshBadge();
  uni.stopPullDownRefresh();
});

onReachBottom(() => {
  void loadMore().catch(toastError);
});
</script>

<style lang="scss" scoped>
.notice {
  min-height: 100vh;
  padding-bottom: $hui-spacing-xl;
  background: $hui-bg-color-page;
}

/* 封面带：只承载标题、未读概览和全部已读，不放大面积装饰 */
.band {
  padding: $hui-spacing-base $hui-gap-page-x $hui-spacing-lg;
  background: $hui-color-primary;

  &__head {
    display: flex;
    align-items: center;
    min-height: $hui-tap-height;
  }

  &__title {
    flex: 1;
    min-width: 0;
    font-size: $hui-font-size-lg;
    font-weight: $hui-font-weight-semibold;
    line-height: $hui-line-height-tight;
    color: $hui-text-color-inverse;
  }

  &__action {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    height: $hui-tap-height;
    margin-left: $hui-spacing-sm;
    padding: 0 $hui-spacing-base;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-inverse;
    /* 主色实底上没有可用的浅色令牌，只能叠半透明白 */
    background: rgba(255, 255, 255, 0.18);
    border: 2rpx solid rgba(255, 255, 255, 0.42);
    border-radius: $hui-radius-pill;

    &--muted {
      color: rgba(255, 255, 255, 0.72);
      border-color: rgba(255, 255, 255, 0.24);
    }

    &--busy {
      opacity: 0.72;
    }
  }

  &__sub {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-inverse;
    opacity: 0.9;
  }
}

.filter {
  margin: -#{$hui-spacing-md} $hui-gap-page-x 0;
  padding: $hui-spacing-sm 0;
  background: $hui-bg-color;
  border-radius: $hui-radius-lg;
  box-shadow: $hui-shadow-card;

  &__row {
    display: flex;
    align-items: center;
    padding: 0 $hui-spacing-sm $hui-spacing-xs;
  }

  &__types {
    white-space: nowrap;
  }

  &__types-inner {
    display: inline-flex;
    align-items: center;
    padding: 0 $hui-spacing-sm;
  }

  &__chip {
    flex-shrink: 0;
    height: $hui-tap-height;
    margin-right: $hui-spacing-xs;
    padding: 0 $hui-spacing-base;
    font-size: $hui-font-size-sm;
  }
}

.notice__card {
  display: flex;
  flex-direction: column;
  margin: $hui-spacing-base $hui-gap-page-x 0;
  background: $hui-bg-color;
  border: $hui-hairline;
  border-radius: $hui-radius-lg;
  overflow: hidden;
}

.row {
  display: flex;
  align-items: flex-start;
  min-height: calc(#{$hui-tap-height} + #{$hui-spacing-base});
  padding: $hui-spacing-base;

  &__icon {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    width: 72rpx;
    height: 72rpx;
    background: $hui-bg-color-subtle;
    border-radius: 50%;

    &--unread {
      background: $hui-color-primary-light;
    }
  }

  &__main {
    flex: 1;
    min-width: 0;
    margin-left: $hui-spacing-sm;
  }

  &__head {
    display: flex;
    align-items: center;
  }

  &__title {
    flex: 1;
    min-width: 0;
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-medium;
    line-height: $hui-line-height-tight;
    color: $hui-text-color;
  }

  &__dot {
    flex-shrink: 0;
    width: 16rpx;
    height: 16rpx;
    margin-left: $hui-spacing-xs;
    background: $hui-color-danger;
    border-radius: 50%;
  }

  &__content {
    display: block;
    margin-top: 4rpx;
    font-size: $hui-font-size-sm;
    line-height: $hui-line-height-base;
    color: $hui-text-color-secondary;
  }

  &__meta {
    display: flex;
    align-items: center;
    margin-top: $hui-spacing-xs;
  }

  &__actor {
    max-width: 60%;
    margin-right: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-placeholder;
  }

  &__time {
    font-size: $hui-font-size-xs;
    color: $hui-text-color-placeholder;
  }

  &__arrow {
    flex-shrink: 0;
    align-self: center;
    margin-left: $hui-spacing-xs;
  }
}

.notice__hint {
  padding: $hui-spacing-base 0;
  font-size: $hui-font-size-xs;
  text-align: center;
  color: $hui-text-color-secondary;
}
</style>
