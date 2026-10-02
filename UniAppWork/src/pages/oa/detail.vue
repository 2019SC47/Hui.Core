<template>
  <view class="detail">
    <state-block :state="state" :error-text="errorText" @retry="loadDetail">
      <view class="body" v-if="rows.length">
        <view class="head">
          <view class="head__title-row">
            <text class="head__title">{{ title }}</text>
            <text class="hui-chip" :class="oaStatusChip(item?.status ?? 0)">
              {{ OA_REQUEST_STATUS_TEXT[item?.status ?? 0] }}
            </text>
          </view>
          <text class="head__no">{{ item?.requestNo }}</text>
        </view>

        <view class="section">
          <view v-for="row in rows" :key="row.label" class="row hui-row-line">
            <text class="row__label">{{ row.label }}</text>
            <text class="row__value">{{ row.value }}</text>
          </view>
        </view>

        <view
          v-if="item?.workflowInstanceId"
          class="progress"
          hover-class="hui-press"
          @tap="openWorkflow"
        >
          <text class="progress__text">查看审批进度</text>
          <view class="hui-icon is-xs hui-icon--chevron-right" />
        </view>
      </view>
    </state-block>

    <view v-if="canSubmit || canCancel" class="bar">
      <button
        v-if="canSubmit"
        class="bar__btn bar__btn--secondary"
        hover-class="hui-press"
        :disabled="acting"
        @tap="edit"
      >
        编辑
      </button>
      <button
        v-if="canSubmit"
        class="bar__btn bar__btn--primary"
        hover-class="hui-press-dark"
        :disabled="acting"
        @tap="submit"
      >
        提交送审
      </button>
      <button
        v-if="!canSubmit && canCancel"
        class="bar__btn bar__btn--danger"
        hover-class="hui-press"
        :disabled="acting"
        @tap="cancel"
      >
        撤销申请
      </button>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad, onShow } from '@dcloudio/uni-app';
import stateBlock from '@/components/state-block/state-block.vue';
import { formatTime } from '@/utils/format';
import { navigateTo } from '@/utils/navigate';
import { showToast, toastError, showConfirm } from '@/utils/ui';
import { ApiError } from '@/api/types';
import {
  cancelOaLeave,
  cancelOaOvertime,
  cancelOaTrip,
  getOaLeave,
  getOaOvertime,
  getOaTrip,
  OA_LEAVE_TYPE_TEXT,
  OA_OVERTIME_SETTLEMENT_TEXT,
  OA_REQUEST_STATUS,
  OA_REQUEST_STATUS_TEXT,
  oaStatusChip,
  submitOaLeave,
  submitOaOvertime,
  submitOaTrip,
  type OaLeave,
  type OaOvertime,
  type OaTrip,
} from '@/api/oa';

type DetailType = 'leave' | 'trip' | 'overtime';

const type = ref<DetailType>('leave');
const id = ref('');
const state = ref<'loading' | 'ready' | 'error'>('loading');
const errorText = ref('加载失败');
const acting = ref(false);

const leave = ref<OaLeave | null>(null);
const trip = ref<OaTrip | null>(null);
const overtime = ref<OaOvertime | null>(null);

const item = computed<OaLeave | OaTrip | OaOvertime | null>(
  () => leave.value ?? trip.value ?? overtime.value
);

const TYPE_TITLE: Record<DetailType, string> = {
  leave: '请假申请',
  trip: '出差申请',
  overtime: '加班申请',
};

const title = computed(() => TYPE_TITLE[type.value]);

const canSubmit = computed(() => item.value?.status === OA_REQUEST_STATUS.draft);
const canCancel = computed(
  () =>
    item.value?.status === OA_REQUEST_STATUS.pending &&
    Boolean(item.value.workflowInstanceId)
);

function formatRange(start?: string, end?: string): string {
  return `${formatTime(start)} 至 ${formatTime(end)}`;
}

const rows = computed<Array<{ label: string; value: string }>>(() => {
  if (type.value === 'leave' && leave.value) {
    return [
      { label: '假期类型', value: OA_LEAVE_TYPE_TEXT[leave.value.leaveType] || leave.value.leaveType },
      { label: '请假时段', value: formatRange(leave.value.startAt, leave.value.endAt) },
      { label: '时长', value: `${leave.value.durationHours} 小时` },
      { label: '请假事由', value: leave.value.reason || '—' },
    ];
  }
  if (type.value === 'trip' && trip.value) {
    return [
      { label: '目的地', value: trip.value.destination },
      { label: '出差时段', value: formatRange(trip.value.startAt, trip.value.endAt) },
      { label: '预计费用', value: `¥ ${trip.value.estimatedAmount}` },
      { label: '出差事由', value: trip.value.reason || '—' },
    ];
  }
  if (type.value === 'overtime' && overtime.value) {
    return [
      { label: '加班时段', value: formatRange(overtime.value.startAt, overtime.value.endAt) },
      {
        label: '时长',
        value: `${Math.floor(overtime.value.durationMinutes / 60)} 小时 ${overtime.value.durationMinutes % 60} 分`,
      },
      {
        label: '结算方式',
        value: OA_OVERTIME_SETTLEMENT_TEXT[overtime.value.settlementType] || overtime.value.settlementType,
      },
      { label: '加班事由', value: overtime.value.reason || '—' },
    ];
  }
  return [];
});

async function loadDetail(): Promise<void> {
  state.value = 'loading';
  try {
    if (type.value === 'leave') {
      leave.value = await getOaLeave(id.value);
    } else if (type.value === 'trip') {
      trip.value = await getOaTrip(id.value);
    } else {
      overtime.value = await getOaOvertime(id.value);
    }
    state.value = 'ready';
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      uni.redirectTo({ url: '/pages/error/404' });
      return;
    }
    errorText.value = error instanceof Error && error.message ? error.message : '加载失败';
    state.value = 'error';
  }
}

function openWorkflow(): void {
  if (item.value?.workflowInstanceId) {
    navigateTo(`/pages/workflow/instance?id=${item.value.workflowInstanceId}&canCancel=1`);
  }
}

function edit(): void {
  const url =
    type.value === 'leave'
      ? 'leave-form'
      : type.value === 'trip'
        ? 'trip-form'
        : 'overtime-form';
  navigateTo(`/pages/oa/${url}?id=${id.value}`);
}

/** 加班提交需要幂等 CommandId：客户端生成一次，失败重试沿用同一命令。 */
function newCommandId(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const rand = (Math.random() * 16) | 0;
    const value = ch === 'x' ? rand : (rand & 0x3) | 0x8;
    return value.toString(16);
  });
}

async function submit(): Promise<void> {
  if (!item.value || acting.value) {
    return;
  }
  if (!(await showConfirm('提交后进入审批流程，草稿不能再修改。确定提交吗？'))) {
    return;
  }

  acting.value = true;
  try {
    if (type.value === 'leave') {
      await submitOaLeave(id.value);
    } else if (type.value === 'trip') {
      await submitOaTrip(id.value);
    } else if (overtime.value) {
      await submitOaOvertime(id.value, newCommandId(), overtime.value.revision);
    }
    showToast('已提交送审', 'success');
    await loadDetail();
  } catch (error) {
    toastError(error, '提交失败');
  } finally {
    acting.value = false;
  }
}

async function cancel(): Promise<void> {
  if (!item.value || acting.value) {
    return;
  }
  const hint =
    item.value.status === OA_REQUEST_STATUS.draft
      ? '草稿撤销后不可恢复。确定撤销吗？'
      : '撤销后审批流程立即终止，且不可恢复。确定撤销吗？';
  if (!(await showConfirm(hint))) {
    return;
  }

  acting.value = true;
  try {
    if (type.value === 'leave') {
      await cancelOaLeave(id.value);
    } else if (type.value === 'trip') {
      await cancelOaTrip(id.value);
    } else {
      await cancelOaOvertime(id.value);
    }
    showToast('已撤销', 'success');
    await loadDetail();
  } catch (error) {
    toastError(error, '撤销失败');
  } finally {
    acting.value = false;
  }
}

/** 编辑 / 提交后回到本页都要看到最新状态。 */
onShow(() => {
  if (id.value) {
    void loadDetail();
  }
});

onLoad((options) => {
  const rawType = options?.type;
  if (rawType === 'leave' || rawType === 'trip' || rawType === 'overtime') {
    type.value = rawType;
  }
  id.value = String(options?.id ?? '');
  if (!id.value) {
    uni.redirectTo({ url: '/pages/error/404' });
    return;
  }
  void loadDetail();
});
</script>

<style lang="scss" scoped>
.detail {
  min-height: 100vh;
  padding-bottom: calc(180rpx + env(safe-area-inset-bottom));
  background: $hui-bg-color-page;
}

.body {
  padding: $hui-spacing-sm $hui-gap-page-x 0;
}

.head {
  padding: $hui-spacing-base;
  background: $hui-bg-color;
  border-radius: $hui-radius-lg;

  &__title-row {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: $hui-spacing-sm;
  }

  &__title {
    flex: 1;
    min-width: 0;
    font-size: $hui-font-size-lg;
    font-weight: $hui-font-weight-semibold;
    line-height: 48rpx;
    color: $hui-text-color;
  }

  &__no {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }
}

.section {
  padding: $hui-spacing-xs $hui-spacing-base;
  margin-top: $hui-spacing-sm;
  background: $hui-bg-color;
  border-radius: $hui-radius-lg;
}

.row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: $hui-spacing-base;
  padding: $hui-spacing-sm 0;

  &__label {
    flex-shrink: 0;
    font-size: $hui-font-size-sm;
    line-height: 40rpx;
    color: $hui-text-color-secondary;
  }

  &__value {
    flex: 1;
    min-width: 0;
    font-size: $hui-font-size-sm;
    line-height: 40rpx;
    color: $hui-text-color;
    text-align: right;
    word-break: break-all;
  }
}

.progress {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: $hui-spacing-base;
  margin-top: $hui-spacing-sm;
  background: $hui-bg-color;
  border-radius: $hui-radius-lg;

  &__text {
    font-size: $hui-font-size-sm;
    color: $hui-color-primary-text;
  }
}

.bar {
  position: fixed;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 3;
  display: flex;
  gap: $hui-spacing-sm;
  padding: $hui-spacing-sm $hui-gap-page-x;
  padding-bottom: calc(#{$hui-spacing-sm} + env(safe-area-inset-bottom));
  background: $hui-bg-color;
  box-shadow: $hui-shadow-bar;

  &__btn {
    display: flex;
    flex: 1;
    align-items: center;
    justify-content: center;
    height: $hui-tap-height;
    margin: 0;
    font-size: $hui-font-size-md;
    border-radius: $hui-radius-btn;

    &::after {
      border: none;
    }

    &--primary {
      color: $hui-text-color-inverse;
      background: $hui-color-primary;
    }

    &--secondary {
      color: $hui-color-primary-text;
      background: $hui-color-primary-light;
    }

    &--danger {
      color: $hui-color-danger;
      background: $hui-color-danger-light;
    }

    &[disabled] {
      opacity: 0.6;
    }
  }
}
</style>
