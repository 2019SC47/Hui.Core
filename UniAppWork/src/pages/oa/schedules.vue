<template>
  <view class="schedules">
    <view class="range">
      <picker mode="date" :value="startDate" @change="onStartDate">
        <view class="range__picker" hover-class="hui-press">
          <text class="range__value">{{ startDate }}</text>
        </view>
      </picker>
      <text class="range__sep">至</text>
      <picker mode="date" :value="endDate" @change="onEndDate">
        <view class="range__picker" hover-class="hui-press">
          <text class="range__value">{{ endDate }}</text>
        </view>
      </picker>
    </view>

    <state-block
      :state="state"
      :error-text="errorText"
      empty-text="这个时段还没有日程"
      empty-hint="点右下角可以记一条"
      @retry="load"
    >
      <view class="list">
        <view
          v-for="row in items"
          :key="row.id"
          class="card"
          hover-class="hui-press"
          @tap="openForm(row.id)"
        >
          <view class="card__head">
            <text class="card__title hui-ellipsis">{{ row.title }}</text>
            <text class="hui-chip">{{ row.scheduleType }}</text>
          </view>
          <text class="card__info">{{ timeText(row) }}</text>
          <text v-if="row.description" class="card__desc hui-ellipsis">{{ row.description }}</text>
        </view>
      </view>
    </state-block>

    <view class="fab" hover-class="hui-press-dark" @tap="openForm()">
      <view class="hui-icon hui-icon--plus is-inverse" />
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { onPullDownRefresh, onShow } from '@dcloudio/uni-app';
import stateBlock from '@/components/state-block/state-block.vue';
import { listOaSchedules, type OaSchedule } from '@/api/oa';
import { defaultScheduleRange, sameScheduleOwner, scheduleListQuery } from '@/api/oa-schedule';
import { ApiError, StaleApiError } from '@/api/types';
import { formatTime } from '@/utils/format';
import { navigateTo } from '@/utils/navigate';
import { showToast } from '@/utils/ui';
import { getUserId } from '@/utils/token';
const initialRange = defaultScheduleRange();
const startDate = ref(initialRange.startDate);
const endDate = ref(initialRange.endDate);
const items = ref<OaSchedule[]>([]);
const state = ref<'ready' | 'loading' | 'empty' | 'error'>('loading');
const errorText = ref('日程加载失败');
const loadedFor = ref('');
let loadSeq = 0;

function timeText(row: OaSchedule): string {
  if (row.isAllDay) {
    const start = row.startAt.slice(0, 10);
    const end = row.endAt.slice(0, 10);
    return start === end ? `${start} 全天` : `${start} 至 ${end} 全天`;
  }
  return `${formatTime(row.startAt)} – ${formatTime(row.endAt)}`;
}

function onStartDate(event: { detail: { value: string } }): void {
  startDate.value = event.detail.value;
  void load();
}

function onEndDate(event: { detail: { value: string } }): void {
  endDate.value = event.detail.value;
  void load();
}

async function load(): Promise<void> {
  const query = scheduleListQuery(startDate.value, endDate.value);
  if ('error' in query) {
    showToast(query.error);
    return;
  }

  const requestUserId = getUserId();
  const seq = ++loadSeq;
  if (loadedFor.value !== requestUserId) {
    items.value = [];
  }
  state.value = items.value.length ? 'ready' : 'loading';

  try {
    const rows = await listOaSchedules(query);
    if (seq !== loadSeq || !sameScheduleOwner(requestUserId, getUserId())) {
      return;
    }
    items.value = rows;
    loadedFor.value = requestUserId;
    state.value = rows.length ? 'ready' : 'empty';
  } catch (error) {
    if (seq !== loadSeq || !sameScheduleOwner(requestUserId, getUserId()) || error instanceof StaleApiError) {
      return;
    }
    errorText.value = error instanceof ApiError && error.message ? error.message : '日程加载失败';
    state.value = 'error';
  }
}

function openForm(id?: string): void {
  navigateTo(id ? `/pages/oa/schedule-form?id=${id}` : '/pages/oa/schedule-form');
}

onShow(() => {
  void load();
});

onPullDownRefresh(async () => {
  try {
    await load();
  } finally {
    uni.stopPullDownRefresh();
  }
});
</script>

<style lang="scss" scoped>
.schedules {
  min-height: 100vh;
  padding-bottom: calc(160rpx + env(safe-area-inset-bottom));
  background: $hui-bg-color-page;
}

.range {
  display: flex;
  align-items: center;
  gap: $hui-spacing-sm;
  padding: $hui-spacing-sm $hui-gap-page-x 0;

  picker {
    flex: 1;
  }

  &__picker {
    display: flex;
    align-items: center;
    min-height: $hui-tap-height;
    padding: 0 $hui-spacing-base;
    background: $hui-bg-color;
    border-radius: $hui-radius-btn;
  }

  &__value {
    font-size: $hui-font-size-sm;
    color: $hui-text-color;
  }

  &__sep {
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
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
    gap: $hui-spacing-xs;
  }

  &__title {
    flex: 1;
    min-width: 0;
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-medium;
    line-height: 44rpx;
    color: $hui-text-color;
  }

  &__info,
  &__desc {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }
}

.fab {
  position: fixed;
  right: $hui-gap-page-x;
  bottom: calc(48rpx + env(safe-area-inset-bottom));
  z-index: 3;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 96rpx;
  height: 96rpx;
  background: $hui-color-primary;
  border-radius: $hui-radius-btn;
}
</style>
