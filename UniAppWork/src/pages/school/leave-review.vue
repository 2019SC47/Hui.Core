<template>
  <view class="review">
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
      empty-text="没有待处理的请假申请"
      empty-hint="学生提交请假后会进入这里"
      :error-text="list.errorText.value"
      @retry="reload"
    >
      <view class="list">
        <view v-for="row in list.items.value" :key="row.id" class="card">
          <view class="card__head">
            <text class="card__student hui-ellipsis">{{ row.studentName }}</text>
            <text class="card__no">{{ row.studentNo }}</text>
          </view>
          <view class="card__row">
            <text class="card__type">{{ SCHOOL_LEAVE_TYPE_TEXT[row.leaveType] || row.leaveType }}</text>
            <text class="hui-chip" :class="schoolLeaveChip(row.status)">
              {{ SCHOOL_LEAVE_STATUS_TEXT[row.status] || row.status }}
            </text>
          </view>
          <text class="card__range">{{ row.startDate }} 至 {{ row.endDate }}</text>
          <text class="card__reason hui-clamp-2">{{ row.reason }}</text>
          <view v-if="row.status === SCHOOL_LEAVE_STATUS.pending" class="card__actions">
            <text
              class="card__btn is-reject"
              :class="{ 'is-disabled': actingId === row.id }"
              hover-class="hui-press"
              @tap="onReview(row, false)"
            >
              驳回
            </text>
            <text
              class="card__btn is-pass"
              :class="{ 'is-disabled': actingId === row.id }"
              hover-class="hui-press-dark"
              @tap="onReview(row, true)"
            >
              批准
            </text>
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
import { ref } from 'vue';
import { onLoad, onPullDownRefresh, onReachBottom } from '@dcloudio/uni-app';
import stateBlock from '@/components/state-block/state-block.vue';
import { usePagedList } from '@/composables/use-paged-list';
import { promptText, showToast, toastError } from '@/utils/ui';
import {
  listTeacherLeaves,
  reviewTeacherLeave,
  schoolLeaveChip,
  SCHOOL_LEAVE_STATUS,
  SCHOOL_LEAVE_STATUS_TEXT,
  SCHOOL_LEAVE_TYPE_TEXT,
  type SchoolTeacherLeave,
} from '@/api/school';

/** 请假审核：默认只看待审批；批准可附意见，驳回必须写明理由。 */

const FILTERS = [
  { label: SCHOOL_LEAVE_STATUS_TEXT[SCHOOL_LEAVE_STATUS.pending], value: SCHOOL_LEAVE_STATUS.pending },
  { label: '全部', value: '' },
  { label: SCHOOL_LEAVE_STATUS_TEXT[SCHOOL_LEAVE_STATUS.approved], value: SCHOOL_LEAVE_STATUS.approved },
  { label: SCHOOL_LEAVE_STATUS_TEXT[SCHOOL_LEAVE_STATUS.rejected], value: SCHOOL_LEAVE_STATUS.rejected },
];

const schoolId = ref('');
const status = ref<string>(SCHOOL_LEAVE_STATUS.pending);
/** 审核是单行动作：请求和意见输入框都未结束时，不允许对同一行再次发起。 */
const actingId = ref('');

const list = usePagedList((pageIndex, pageSize) =>
  listTeacherLeaves({ schoolId: schoolId.value || undefined, status: status.value || undefined, pageIndex, pageSize })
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

async function onReview(row: SchoolTeacherLeave, approved: boolean): Promise<void> {
  if (actingId.value) {
    return;
  }
  actingId.value = row.id;
  const comment = await promptText(
    approved ? '批准请假' : '驳回请假',
    approved ? '审批意见（可选）' : '请填写驳回理由'
  );
  if (comment === null) {
    actingId.value = '';
    return;
  }
  const trimmed = comment.trim();
  if (!approved && !trimmed) {
    showToast('请填写驳回理由');
    actingId.value = '';
    return;
  }

  try {
    await reviewTeacherLeave(row.id, {
      schoolId: schoolId.value || undefined,
      approved,
      comment: trimmed || undefined,
    });
    showToast(approved ? '已批准' : '已驳回', 'success');
    // 审核已成功，刷新失败只落到列表错误态，不能再报「处理失败」。
    await reload().catch(() => {});
  } catch (error) {
    toastError(error, '处理失败');
  } finally {
    actingId.value = '';
  }
}

onLoad((options) => {
  schoolId.value = String(options?.schoolId ?? '');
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
.review {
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
    align-items: baseline;
    justify-content: space-between;
    gap: $hui-spacing-sm;
  }

  &__student {
    flex: 1;
    min-width: 0;
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color;
  }

  &__no {
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-top: $hui-spacing-xs;
  }

  &__type {
    font-size: $hui-font-size-sm;
    color: $hui-text-color;
  }

  &__range {
    display: block;
    margin-top: 4rpx;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }

  &__reason {
    margin-top: 4rpx;
    font-size: $hui-font-size-sm;
    line-height: 44rpx;
    color: $hui-text-color-secondary;
  }

  &__actions {
    display: flex;
    justify-content: flex-end;
    gap: $hui-spacing-sm;
    margin-top: $hui-spacing-sm;
    padding-top: $hui-spacing-sm;
    border-top: $hui-hairline;
  }

  &__btn {
    padding: 0 $hui-spacing-lg;
    height: 64rpx;
    line-height: 64rpx;
    font-size: $hui-font-size-sm;
    border-radius: $hui-radius-pill;

    &.is-reject {
      color: $hui-color-danger;
      border: $hui-hairline;
    }

    &.is-pass {
      color: $hui-text-color-inverse;
      background: $hui-color-primary;
    }

    &.is-disabled {
      opacity: 0.6;
    }
  }
}

.list__more {
  padding: $hui-spacing-base 0;
  font-size: $hui-font-size-xs;
  text-align: center;
  color: $hui-text-color-secondary;
}
</style>
