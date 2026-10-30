<template>
  <view class="notices">
    <state-block :state="list.state.value" :error-text="list.errorText.value" @retry="() => list.beginLoad(true)" empty-text="暂无公告">
      <view class="list">
        <view
          v-for="row in list.items.value"
          :key="row.id"
          class="card"
          hover-class="hui-press"
          @tap="openDetail(row)"
        >
          <view class="card__head">
            <view v-if="!row.isRead" class="card__dot" />
            <text class="card__title hui-ellipsis">{{ row.title }}</text>
            <text class="hui-chip">{{ NOTICE_TYPE_TEXT[row.noticeType] || row.noticeType }}</text>
          </view>
          <view class="card__meta">
            <text v-if="row.isTop" class="hui-chip is-top">置顶</text>
            <text class="card__time">{{ formatTime(row.publishAt || row.createdAt) }}</text>
          </view>
        </view>

        <view v-if="list.loadingMore.value" class="list__more">加载中…</view>
        <view v-else-if="list.finished.value && list.items.value.length" class="list__more">
          共 {{ list.totalCount.value }} 条
        </view>
      </view>
    </state-block>
  </view>
</template>

<script setup lang="ts">
import { onPullDownRefresh, onReachBottom, onShow } from '@dcloudio/uni-app';
import stateBlock from '@/components/state-block/state-block.vue';
import { navigateTo } from '@/utils/navigate';
import { formatTime } from '@/utils/format';
import { usePagedList } from '@/composables/use-paged-list';
import { listOaNotices, type OaNotice } from '@/api/oa';

/** 服务端 NoticeTypes：行政公告域当前只有这两类，新类型原样透出。 */
const NOTICE_TYPE_TEXT: Record<string, string> = {
  announcement: '公告',
  notice: '通知',
};

const list = usePagedList<OaNotice>((pageIndex, pageSize) => listOaNotices(pageIndex, pageSize));

onShow(() => {
  // 从详情返回时刷新已读状态
  list.beginLoad(true);
});

onPullDownRefresh(async () => {
  try {
    await list.loadQuiet(true);
  } finally {
    uni.stopPullDownRefresh();
  }
});

onReachBottom(() => {
  void list.loadMore();
});

function openDetail(row: OaNotice): void {
  navigateTo(`/pages/oa/notice?id=${row.id}`);
}
</script>

<style lang="scss" scoped>
.notices {
  min-height: 100vh;
  padding-bottom: calc($hui-spacing-xl + env(safe-area-inset-bottom));
  background: $hui-bg-color-page;
}

.list {
  padding: $hui-spacing-sm $hui-gap-page-x 0;
}

.card {
  padding: $hui-spacing-base;
  margin-bottom: $hui-spacing-sm;
  background: $hui-bg-color;
  border-radius: $hui-radius-lg;

  &__head {
    display: flex;
    align-items: center;
    gap: $hui-spacing-xs;
  }

  &__dot {
    width: 14rpx;
    height: 14rpx;
    background: $hui-color-danger;
    border-radius: 50%;
    flex-shrink: 0;
  }

  &__title {
    flex: 1;
    min-width: 0;
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-medium;
    line-height: 44rpx;
    color: $hui-text-color;
  }

  &__meta {
    display: flex;
    align-items: center;
    gap: $hui-spacing-sm;
    margin-top: $hui-spacing-xs;
  }

  &__time {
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
