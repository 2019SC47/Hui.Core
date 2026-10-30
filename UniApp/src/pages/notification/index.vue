<template>
  <view class="notice">
    <view class="band">
      <view class="band__head">
        <text class="band__title hui-ellipsis">通知中心</text>
        <view
          v-if="hasRead"
          class="band__action"
          :class="{ 'band__action--busy': purging }"
          hover-class="hui-press-dark"
          @tap="purgeRead"
        >
          {{ purging ? '处理中…' : '清空已读' }}
        </view>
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
            <text v-if="typeUnreadOf(option.value)" class="filter__num">{{ typeUnreadOf(option.value) }}</text>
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
            <view :class="iconOf(item.type)" />
          </view>
          <view class="row__main">
            <view class="row__head">
              <text class="row__title hui-ellipsis">{{ item.title }}</text>
              <view v-if="!item.isRead" class="row__dot" />
            </view>
            <text v-if="item.content" class="row__content hui-clamp-2">{{ item.content }}</text>
            <view class="row__meta">
              <text v-if="item.actorNickname" class="row__actor hui-ellipsis">{{ item.actorNickname }}</text>
              <text class="row__time">{{ timeAgo(item.createdAt) }}</text>
              <text
                class="row__delete"
                :class="{ 'row__delete--busy': deletingId === item.id }"
                hover-class="hui-press"
                @tap.stop="removeOne(item)"
              >
                {{ deletingId === item.id ? '删除中…' : '删除' }}
              </text>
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
import { computed, ref } from 'vue';
import { onPullDownRefresh, onReachBottom, onShow } from '@dcloudio/uni-app';
import {
  NOTIFICATION_TYPE,
  clearRead,
  deleteNotification,
  getUnreadSummary,
  listNotifications,
  markAllRead,
  markRead,
  type Notification,
  type NotificationUnreadSummary,
} from '@/api/notification';
import { useNotificationBadge } from '@/composables/use-notification-badge';
import { usePagedList } from '@/composables/use-paged-list';
import { currentUserId, requireLogin } from '@/utils/auth-guard';
import { navigateTo } from '@/utils/navigate';
import { decreaseUnread, notificationRouteOf, typeUnread } from '@/utils/notification';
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
  { value: NOTIFICATION_TYPE.mention, label: '提及' },
  { value: NOTIFICATION_TYPE.follow, label: '关注' },
  { value: NOTIFICATION_TYPE.friendRequest, label: '好友申请' },
  { value: NOTIFICATION_TYPE.system, label: '系统' },
];

/**
 * 图形类名整串返回：多数类型用 $hui-icons 的 data-URI 背景图，提及没有对应 SVG 结构图形，
 * 用 common/iconfont 同步来的「插入用户」字形，与 H5 端同一标识。
 */
const TYPE_ICONS: Record<string, string> = {
  [NOTIFICATION_TYPE.like]: 'hui-icon is-md hui-icon--like',
  [NOTIFICATION_TYPE.comment]: 'hui-icon is-md hui-icon--comment',
  [NOTIFICATION_TYPE.reply]: 'hui-icon is-md hui-icon--comment',
  [NOTIFICATION_TYPE.mention]: 'hui-glyph is-md icon-a-chaosongrenchaosongyonghu-02',
  [NOTIFICATION_TYPE.follow]: 'hui-icon is-md hui-icon--user-add',
  [NOTIFICATION_TYPE.friendRequest]: 'hui-icon is-md hui-icon--users',
  [NOTIFICATION_TYPE.system]: 'hui-icon is-md hui-icon--bell',
};

const { unreadCount, unreadKnown, refreshBadge } = useNotificationBadge();

const readFilter = ref<ReadFilter>('all');
const typeFilter = ref('');
const clearing = ref(false);
const purging = ref(false);
const deletingId = ref('');
/** null 表示汇总还没成功拉到；标记已读 / 单删 / 清已读只本地增减，不重拉汇总。 */
const summary = ref<NotificationUnreadSummary | null>(null);

const { items, state, errorText, loadingMore, finished, totalCount, replaceItems, load, loadMore } =
  usePagedList((pageIndex, pageSize) =>
    listNotifications({
      pageIndex,
      pageSize,
      isRead: readFilter.value === 'unread' ? false : undefined,
      type: typeFilter.value || undefined,
    })
  );

/** 汇总优先：未到齐前退回 unread-count 的结果，两处数字必有其一。 */
const summaryTotal = computed(() =>
  summary.value ? summary.value.total : unreadKnown.value ? unreadCount.value : null
);

const noUnread = computed(() => summaryTotal.value === 0);

const unreadSummary = computed(() => {
  const count = summaryTotal.value;

  if (count === null) {
    return '未读数量暂未获取，下拉可重试';
  }

  return count ? `${count} 条未读` : '通知都已读过';
});

/** 「清空已读」只删已读记录，当前列表里看不到已读项就没有入口。 */
const hasRead = computed(() => items.value.some((item) => item.isRead));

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

/** 空串 type 就是「全部类型」胶囊，取 total；无未读返回空串不占位。 */
function typeUnreadOf(type: string): string {
  const count = typeUnread(summary.value, type);

  return count > 99 ? '99+' : count ? String(count) : '';
}

async function reload(): Promise<void> {
  await load(true).catch(() => undefined);
}

async function loadSummary(): Promise<void> {
  try {
    summary.value = await getUnreadSummary();
  } catch {
    // 汇总只是筛选条上的补充数字，失败时保留上一次结果，不挡住列表。
  }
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
  return TYPE_ICONS[type] ?? 'hui-icon is-md hui-icon--bell';
}

function routeOf(item: Notification): string {
  return notificationRouteOf(item);
}

/** 已读且无处可去的行不响应点击，就不该有按下反馈。 */
function pressClass(item: Notification): string {
  return !item.isRead || routeOf(item) ? 'hui-press' : '';
}

async function markAsRead(item: Notification): Promise<void> {
  item.isRead = true;
  try {
    await markRead(item.id);
    summary.value = decreaseUnread(summary.value, item.type);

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
  } else if (item.bizType) {
    showToast('该业务暂无移动端详情');
  }
}

/** 单删口径与「我的动态-浏览历史」一致：先确认，成功后本地删行并同步计数，不整页重拉。 */
async function removeOne(item: Notification): Promise<void> {
  if (deletingId.value) {
    return;
  }

  // 锁必须在确认框之前：确认框出现前连点第二次会绕过上面的检查，两次调用都继续走删除
  deletingId.value = item.id;
  const confirmed = await showConfirm('仅删除这一条通知，删除后不可恢复，其他通知不受影响。', '删除通知');
  if (!confirmed) {
    deletingId.value = '';
    return;
  }

  try {
    await deleteNotification(item.id);
    totalCount.value = Math.max(0, totalCount.value - 1);
    if (!item.isRead) {
      summary.value = decreaseUnread(summary.value, item.type);
    }
    replaceItems(items.value.filter((row) => row.id !== item.id));
    showToast('已删除', 'success');
  } catch (error) {
    toastError(error, '删除失败');
  } finally {
    deletingId.value = '';
    void refreshBadge();
  }
}

/** 清空已读只删已读记录：未读汇总不动，本页按当前筛选结果本地收敛。 */
async function purgeRead(): Promise<void> {
  if (purging.value) {
    return;
  }

  // 同单删：先占锁再等确认，避免确认框出现前的重复点击发出两次清空请求
  purging.value = true;
  const confirmed = await showConfirm(
    '会删除当前账号下所有已读通知，删除后不可恢复，未读通知不受影响。',
    '清空已读'
  );
  if (!confirmed) {
    purging.value = false;
    return;
  }

  try {
    await clearRead();
    const removed = items.value.filter((row) => row.isRead).length;
    totalCount.value = Math.max(0, totalCount.value - removed);
    replaceItems(items.value.filter((row) => !row.isRead));
    showToast('已清空已读通知', 'success');
  } catch (error) {
    toastError(error, '清空失败');
  } finally {
    purging.value = false;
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

  // 全部已读是一次性批量写，先占锁再等确认
  clearing.value = true;
  const accepted = await showConfirm(
    '会清掉你所有的未读通知，不只是当前筛选出来的这些。',
    '全部标记为已读'
  );
  if (!accepted) {
    clearing.value = false;
    return;
  }

  try {
    await markAllRead();
    summary.value = { total: 0, byType: {} };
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
    void loadSummary();
  }
});

onPullDownRefresh(async () => {
  await reload();
  void refreshBadge();
  void loadSummary();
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

  /* 类型未读数只做轻量提示，超过 99 归到 99+，样式跟随胶囊本身 */
  &__num {
    margin-left: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    color: $hui-color-primary-text;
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

    /* 提及行是 iconfont 字形，颜色只能靠 color 继承，取和 data-URI 灰阶图形同档的次级灰 */
    color: $hui-text-color-secondary;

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

  /* 删除是不可逆动作但只针对单条，用主文字色压低存在感，点击前必过确认框 */
  &__delete {
    flex-shrink: 0;
    margin-left: auto;
    padding: $hui-spacing-xs $hui-spacing-sm;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
    border-radius: $hui-radius-sm;

    &--busy {
      color: $hui-text-color-disabled;
    }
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
