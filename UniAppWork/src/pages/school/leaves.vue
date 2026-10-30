<template>
  <view class="leaves">
    <scroll-view class="filters" scroll-x>
      <view
        v-for="option in FILTERS"
        :key="option.value"
        class="chip"
        :class="{ 'is-active': status === option.value }"
        hover-class="hui-press"
        @tap="onFilter(option.value)"
      >
        {{ option.label }}
      </view>
    </scroll-view>

    <state-block
      :state="list.state.value"
      empty-text="暂无请假记录"
      empty-hint="点击右下角发起一条请假申请"
      :error-text="list.errorText.value"
      @retry="reload"
    >
      <view class="list">
        <view v-for="row in list.items.value" :key="row.id" class="card">
          <view class="card__head">
            <text class="card__type">{{ SCHOOL_LEAVE_TYPE_TEXT[row.leaveType] || row.leaveType }}</text>
            <text class="hui-chip" :class="schoolLeaveChip(row.status)">
              {{ SCHOOL_LEAVE_STATUS_TEXT[row.status] || row.status }}
            </text>
          </view>
          <text class="card__range">{{ row.startDate }} 至 {{ row.endDate }}</text>
          <text class="card__reason hui-clamp-2">{{ row.reason }}</text>
          <view class="card__foot">
            <text class="card__time">申请于 {{ formatTime(row.createdAt) }}</text>
            <text
              v-if="row.status === SCHOOL_LEAVE_STATUS.pending"
              class="card__action"
              hover-class="hui-press"
              @tap="onCancel(row)"
            >
              撤回
            </text>
          </view>
        </view>

        <view v-if="list.loadingMore.value" class="list__more">加载中…</view>
        <view v-else-if="list.finished.value && list.items.value.length" class="list__more">
          共 {{ list.totalCount.value }} 条
        </view>
      </view>
    </state-block>

    <view class="fab" hover-class="hui-press-dark" @tap="goCreate">
      <view class="hui-icon is-md hui-icon--plus is-inverse" />
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { onLoad, onPullDownRefresh, onReachBottom, onShow } from '@dcloudio/uni-app';
import stateBlock from '@/components/state-block/state-block.vue';
import { usePagedList } from '@/composables/use-paged-list';
import { formatTime } from '@/utils/format';
import { showConfirm, showToast, toastError } from '@/utils/ui';
import { navigateTo } from '@/utils/navigate';
import {
  cancelStudentLeave,
  listStudentLeaves,
  schoolLeaveChip,
  SCHOOL_LEAVE_STATUS,
  SCHOOL_LEAVE_STATUS_TEXT,
  SCHOOL_LEAVE_TYPE_TEXT,
  type SchoolStudentLeave,
} from '@/api/school';

/** 我的请假：待审批可撤回；撤回后由服务端把状态改为 CANCELLED。 */

const FILTERS = [
  { label: '全部', value: '' },
  { label: SCHOOL_LEAVE_STATUS_TEXT[SCHOOL_LEAVE_STATUS.pending], value: SCHOOL_LEAVE_STATUS.pending },
  { label: SCHOOL_LEAVE_STATUS_TEXT[SCHOOL_LEAVE_STATUS.approved], value: SCHOOL_LEAVE_STATUS.approved },
  { label: SCHOOL_LEAVE_STATUS_TEXT[SCHOOL_LEAVE_STATUS.rejected], value: SCHOOL_LEAVE_STATUS.rejected },
  { label: SCHOOL_LEAVE_STATUS_TEXT[SCHOOL_LEAVE_STATUS.cancelled], value: SCHOOL_LEAVE_STATUS.cancelled },
];

const schoolId = ref('');
const status = ref('');
let firstShow = true;

const list = usePagedList((pageIndex, pageSize) =>
  listStudentLeaves({ schoolId: schoolId.value || undefined, status: status.value || undefined, pageIndex, pageSize })
);

function reload(): Promise<void> {
  return list.loadQuiet(true);
}

function onFilter(value: string): void {
  if (value === status.value) {
    return;
  }
  status.value = value;
  void reload();
}

async function onCancel(row: SchoolStudentLeave): Promise<void> {
  const confirmed = await showConfirm('撤回后该请假申请不再进入审批，确定撤回？');
  if (!confirmed) {
    return;
  }
  try {
    await cancelStudentLeave(row.id, schoolId.value || undefined);
    showToast('已撤回', 'success');
    await reload();
  } catch (error) {
    toastError(error, '撤回失败');
  }
}

function goCreate(): void {
  navigateTo(`/pages/school/leave-form?schoolId=${schoolId.value}`);
}

onLoad((options) => {
  schoolId.value = String(options?.schoolId ?? '');
  void reload();
});

onShow(() => {
  // 从表单返回时刷新，避免刚提交的申请看不到。
  if (firstShow) {
    firstShow = false;
    return;
  }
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
  void list.loadMore();
});
</script>

<style lang="scss" scoped>
.leaves {
  min-height: 100vh;
  padding-bottom: calc($hui-spacing-xl + env(safe-area-inset-bottom));
  background: $hui-bg-color-page;
}

.filters {
  position: sticky;
  top: 0;
  z-index: 2;
  white-space: nowrap;
  padding: $hui-spacing-sm $hui-gap-page-x;
  background: $hui-bg-color;
  border-bottom: $hui-hairline;
}

.chip {
  display: inline-flex;
  align-items: center;
  height: $hui-tap-height;
  padding: 0 $hui-spacing-base;
  margin-right: $hui-spacing-sm;
  font-size: $hui-font-size-sm;
  color: $hui-text-color-secondary;
  background: $hui-bg-color-page;
  border-radius: $hui-radius-pill;

  &.is-active {
    color: $hui-text-color-inverse;
    background: $hui-color-primary;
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

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: $hui-spacing-sm;
  }

  &__type {
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color;
  }

  &__range {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-sm;
    color: $hui-text-color;
  }

  &__reason {
    margin-top: 4rpx;
    font-size: $hui-font-size-sm;
    line-height: 44rpx;
    color: $hui-text-color-secondary;
  }

  &__foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-top: $hui-spacing-sm;
  }

  &__time {
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__action {
    padding: 0 $hui-spacing-base;
    height: 56rpx;
    line-height: 56rpx;
    font-size: $hui-font-size-sm;
    color: $hui-color-danger;
    border: $hui-hairline;
    border-radius: $hui-radius-pill;
  }
}

.list__more {
  padding: $hui-spacing-base 0;
  font-size: $hui-font-size-xs;
  text-align: center;
  color: $hui-text-color-secondary;
}

.fab {
  position: fixed;
  right: $hui-gap-page-x;
  bottom: calc($hui-spacing-xl + env(safe-area-inset-bottom));
  display: flex;
  align-items: center;
  justify-content: center;
  width: 96rpx;
  height: 96rpx;
  background: $hui-color-primary;
  border-radius: 50%;
  box-shadow: $hui-shadow-card;
}
</style>
