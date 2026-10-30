<template>
  <view class="notif">
    <view class="tabs">
      <view
        v-for="tab in TABS"
        :key="tab.key"
        class="tabs__item"
        :class="{ 'is-active': active === tab.key }"
        hover-class="hui-press"
        @tap="switchTab(tab.key)"
      >
        <text class="tabs__text">{{ tab.label }}</text>
      </view>
      <view class="tabs__action" hover-class="hui-press" @tap="readAll">
        <text class="tabs__action-text">全部已读</text>
      </view>
    </view>

    <state-block
      :state="current.state.value"
      :empty-text="activeTab.empty"
      :empty-hint="activeTab.emptyHint"
      :error-text="current.errorText.value"
      @retry="reload"
    >
      <view class="list">
        <view
          v-for="row in current.items.value"
          :key="row.id"
          class="card"
          :class="{ 'is-unread': !row.isRead }"
          hover-class="hui-press"
          @tap="openItem(row)"
          @longpress="onItemLongPress(row)"
        >
          <view class="card__head">
            <view v-if="!row.isRead" class="card__dot" />
            <text class="card__title hui-ellipsis">{{ row.title }}</text>
          </view>

          <view v-if="row.content" class="card__content hui-clamp-2">
            <text class="card__content-text">{{ row.content }}</text>
          </view>

          <view class="card__meta">
            <text v-if="bizTextOf(row)" class="hui-chip is-outline">{{ bizTextOf(row) }}</text>
            <text class="card__time">{{ timeAgo(row.createdAt) }}</text>
          </view>
        </view>

        <view v-if="current.loadingMore.value" class="list__more">加载中…</view>
        <view v-else-if="current.finished.value && current.items.value.length" class="list__more">
          共 {{ current.totalCount.value }} 条
        </view>
      </view>
    </state-block>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onPullDownRefresh, onReachBottom, onShow } from '@dcloudio/uni-app';
import stateBlock from '@/components/state-block/state-block.vue';
import { usePagedList } from '@/composables/use-paged-list';
import { navigateTo } from '@/utils/navigate';
import { timeAgo } from '@/utils/format';
import { showToast } from '@/utils/ui';
import {
  deleteNotification,
  listNotifications,
  markAllRead,
  markRead,
  notificationDeepLink,
  type Notification,
} from '@/api/notification';

type TabKey = 'all' | 'unread';

const TABS: Array<{ key: TabKey; label: string }> = [
  { key: 'all', label: '全部' },
  { key: 'unread', label: '未读' },
];

/** BizType 的展示文案；审批结果通知标题已含业务信息，这里只补业务类别。 */
const BIZ_TEXT: Record<string, string> = {
  'oa.leave': '请假',
  'oa.trip': '出差',
  'oa.overtime': '加班',
  'oa.expense': '报销',
  'oa.vehicle': '用车',
  'oa.seal': '用印',
  'oa.supply': '物资领用',
  'oa.visitor': '访客',
  'oa.certificate-loan': '证照借用',
  'oa.asset-loan': '资产借用',
  'oa.notice': 'OA 公告',
  'oa.meeting': 'OA 会议',
};

const active = ref<TabKey>('all');

const allList = usePagedList<Notification>((pageIndex, pageSize) =>
  listNotifications({ pageIndex, pageSize })
);
const unreadList = usePagedList<Notification>((pageIndex, pageSize) =>
  listNotifications({ pageIndex, pageSize, isRead: false })
);

const LISTS = { all: allList, unread: unreadList };

const TAB_META: Record<TabKey, { empty: string; emptyHint: string }> = {
  all: { empty: '暂无通知', emptyHint: '审批结果与生产通知会出现在这里' },
  unread: { empty: '没有未读通知', emptyHint: '' },
};

const activeTab = computed(() => TAB_META[active.value]);
const current = computed(() => LISTS[active.value]);

function reload(): Promise<void> {
  return current.value.loadQuiet(true);
}

function switchTab(key: TabKey): void {
  if (active.value === key) {
    return;
  }
  active.value = key;
  void reload();
}

function bizTextOf(row: Notification): string {
  return (row.bizType && BIZ_TEXT[row.bizType]) || '';
}

/** 点开即已读；命中本端页面才深链，其余按契约只标已读给明确提示。 */
async function openItem(row: Notification): Promise<void> {
  if (!row.isRead) {
    await markRead(row.id).catch(() => undefined);
    row.isRead = true;
  }

  const url = notificationDeepLink(row);
  if (url) {
    navigateTo(url);
    return;
  }
  showToast(row.bizType ? '该业务暂无移动端详情页' : '该通知没有可跳转的业务');
}

function onItemLongPress(row: Notification): void {
  const actions = row.isRead ? ['删除'] : ['标记已读', '删除'];
  uni.showActionSheet({
    itemList: actions,
    success: ({ tapIndex }) => {
      const action = actions[tapIndex];
      if (action === '删除') {
        void removeItem(row);
      } else {
        void markRead(row.id)
          .then(() => {
            row.isRead = true;
          })
          .catch(() => showToast('操作失败，请重试'));
      }
    },
  });
}

async function removeItem(row: Notification): Promise<void> {
  try {
    await deleteNotification(row.id);
  } catch {
    showToast('删除失败，请重试');
    return;
  }
  current.value.replaceItems(current.value.items.value.filter((item) => item.id !== row.id));
}

async function readAll(): Promise<void> {
  try {
    await markAllRead();
  } catch {
    showToast('操作失败，请重试');
    return;
  }
  showToast('已全部标记为已读');
  void reload();
}

/** 从详情页回来刷新已读状态。 */
onShow(() => {
  void reload();
});

onPullDownRefresh(async () => {
  try {
    await reload();
  } finally {
    uni.stopPullDownRefresh();
  }
});

onReachBottom(() => {
  void current.value.loadMore();
});
</script>

<style lang="scss" scoped>
.notif {
  min-height: 100vh;
  padding-bottom: calc($hui-spacing-xl + env(safe-area-inset-bottom));
  background: $hui-bg-color-page;
}

.tabs {
  position: sticky;
  top: 0;
  z-index: 2;
  display: flex;
  align-items: center;
  background: $hui-bg-color;
  border-bottom: $hui-hairline;

  &__item {
    position: relative;
    display: flex;
    flex: 1;
    align-items: center;
    justify-content: center;
    height: $hui-tap-height;

    &.is-active::after {
      position: absolute;
      bottom: 0;
      left: 50%;
      width: 48rpx;
      height: 6rpx;
      background: $hui-color-primary;
      border-radius: $hui-radius-pill;
      content: '';
      transform: translateX(-50%);
    }
  }

  &__text {
    font-size: $hui-font-size-base;
    color: $hui-text-color-secondary;

    .is-active & {
      font-weight: $hui-font-weight-medium;
      color: $hui-color-primary-text;
    }
  }

  &__action {
    flex-shrink: 0;
    padding: 0 $hui-spacing-base;
    height: $hui-tap-height;
    display: flex;
    align-items: center;
    border-left: $hui-hairline;
  }

  &__action-text {
    font-size: $hui-font-size-sm;
    color: $hui-color-primary-text;
  }
}

.list {
  padding: $hui-spacing-sm $hui-gap-page-x 0;
}

.card {
  padding: $hui-spacing-base;
  margin-bottom: $hui-spacing-sm;
  background: $hui-bg-color;
  border-radius: $hui-radius-lg;

  &.is-unread {
    border-left: 6rpx solid $hui-color-primary;
  }

  &__head {
    display: flex;
    align-items: center;
    gap: $hui-spacing-xs;
  }

  &__dot {
    flex-shrink: 0;
    width: 12rpx;
    height: 12rpx;
    background: $hui-color-primary;
    border-radius: $hui-radius-pill;
  }

  &__title {
    flex: 1;
    min-width: 0;
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-medium;
    line-height: 44rpx;
    color: $hui-text-color;
  }

  &__content {
    margin-top: $hui-spacing-xs;
  }

  &__content-text {
    font-size: $hui-font-size-xs;
    line-height: 36rpx;
    color: $hui-text-color-secondary;
  }

  &__meta {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: $hui-spacing-sm;
    margin-top: $hui-spacing-sm;
  }

  &__time {
    flex-shrink: 0;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }
}

.list__more {
  padding: $hui-spacing-base 0;
  font-size: $hui-font-size-xs;
  text-align: center;
  color: $hui-text-color-secondary;
}
</style>
