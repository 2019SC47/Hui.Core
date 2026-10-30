<template>
  <view class="form">
    <view v-if="loading" class="hint">加载中</view>
    <view v-else class="panel">
      <view class="field">
        <text class="field__label">标题</text>
        <input
          v-model="title"
          class="field__input"
          placeholder="要办的事"
          :maxlength="OA_SCHEDULE_TITLE_MAX"
        />
      </view>

      <view class="field">
        <text class="field__label">类型</text>
        <input
          v-model="scheduleType"
          class="field__input"
          placeholder="默认 WORK，保存后转为大写"
          :maxlength="OA_SCHEDULE_TYPE_MAX"
        />
      </view>

      <view class="field">
        <text class="field__label">时间</text>
        <view class="choices">
          <text class="hui-chip" :class="{ 'is-accent': !isAllDay }" hover-class="hui-press" @tap="isAllDay = false">时段</text>
          <text class="hui-chip" :class="{ 'is-accent': isAllDay }" hover-class="hui-press" @tap="isAllDay = true">全天</text>
        </view>
      </view>

      <view class="field">
        <text class="field__label">开始</text>
        <view class="pickers">
          <picker mode="date" :value="startDate" @change="onStartDate">
            <view class="field__picker" hover-class="hui-press">
              <text class="field__picker-value">{{ startDate || '选择日期' }}</text>
            </view>
          </picker>
          <picker v-if="!isAllDay" mode="time" :value="startTime" @change="onStartTime">
            <view class="field__picker" hover-class="hui-press">
              <text class="field__picker-value">{{ startTime || '时间' }}</text>
            </view>
          </picker>
        </view>
      </view>

      <view class="field">
        <text class="field__label">结束</text>
        <view class="pickers">
          <picker mode="date" :value="endDate" @change="onEndDate">
            <view class="field__picker" hover-class="hui-press">
              <text class="field__picker-value">{{ endDate || '选择日期' }}</text>
            </view>
          </picker>
          <picker v-if="!isAllDay" mode="time" :value="endTime" @change="onEndTime">
            <view class="field__picker" hover-class="hui-press">
              <text class="field__picker-value">{{ endTime || '时间' }}</text>
            </view>
          </picker>
        </view>
      </view>

      <view class="field">
        <text class="field__label">提醒</text>
        <view class="choices">
          <text class="hui-chip" :class="{ 'is-accent': !remind }" hover-class="hui-press" @tap="remind = false">不提醒</text>
          <text class="hui-chip" :class="{ 'is-accent': remind }" hover-class="hui-press" @tap="remind = true">提醒</text>
        </view>
        <view v-if="remind" class="pickers pickers--follow">
          <picker mode="date" :value="remindDate" @change="onRemindDate">
            <view class="field__picker" hover-class="hui-press">
              <text class="field__picker-value">{{ remindDate || '选择日期' }}</text>
            </view>
          </picker>
          <picker mode="time" :value="remindTime" @change="onRemindTime">
            <view class="field__picker" hover-class="hui-press">
              <text class="field__picker-value">{{ remindTime || '时间' }}</text>
            </view>
          </picker>
        </view>
      </view>

      <view class="field">
        <text class="field__label">说明</text>
        <textarea
          v-model="description"
          class="field__textarea"
          placeholder="可选"
          :maxlength="OA_SCHEDULE_DESCRIPTION_MAX"
        />
        <text class="field__count">{{ description.length }}/{{ OA_SCHEDULE_DESCRIPTION_MAX }}</text>
      </view>
    </view>

    <button v-if="!loading" class="save" hover-class="hui-press-dark" :disabled="saving || deleting" @tap="save">
      {{ saving ? '保存中' : editId ? '保存修改' : '保存' }}
    </button>
    <button
      v-if="!loading && editId"
      class="remove"
      hover-class="hui-press"
      :disabled="saving || deleting"
      @tap="remove"
    >
      {{ deleting ? '删除中' : '删除' }}
    </button>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { deleteOaSchedule, listOaSchedules, saveOaSchedule } from '@/api/oa';
import {
  OA_SCHEDULE_DESCRIPTION_MAX,
  OA_SCHEDULE_TITLE_MAX,
  OA_SCHEDULE_TYPE_DEFAULT,
  OA_SCHEDULE_TYPE_MAX,
  buildSchedulePayload,
  formatLocalDate,
  sameScheduleOwner,
  splitDateTime,
} from '@/api/oa-schedule';
import { StaleApiError } from '@/api/types';
import { useFormGuard, formIsDirty } from '@/composables/use-form-guard';
import { navigateBack } from '@/utils/navigate';
import { showConfirm, showToast, toastError } from '@/utils/ui';
import { getUserId } from '@/utils/token';
const editId = ref('');
const loading = ref(false);
const saving = ref(false);
const deleting = ref(false);
const title = ref('');
const scheduleType = ref(OA_SCHEDULE_TYPE_DEFAULT);
const description = ref('');
const isAllDay = ref(false);
const today = formatLocalDate(new Date());
const startDate = ref(today);
const startTime = ref('09:00');
const endDate = ref(today);
const endTime = ref('10:00');
const remind = ref(false);
const remindDate = ref(today);
const remindTime = ref('08:30');

function snapshot(): string {
  return JSON.stringify([
    title.value,
    scheduleType.value,
    description.value,
    isAllDay.value,
    startDate.value,
    startTime.value,
    endDate.value,
    endTime.value,
    remind.value,
    remindDate.value,
    remindTime.value,
  ]);
}

let formInitial = snapshot();
function markFormPristine(): void {
  formInitial = snapshot();
}
useFormGuard(() => formIsDirty(snapshot(), formInitial));

function onStartDate(event: { detail: { value: string } }): void {
  startDate.value = event.detail.value;
}
function onStartTime(event: { detail: { value: string } }): void {
  startTime.value = event.detail.value;
}
function onEndDate(event: { detail: { value: string } }): void {
  endDate.value = event.detail.value;
}
function onEndTime(event: { detail: { value: string } }): void {
  endTime.value = event.detail.value;
}
function onRemindDate(event: { detail: { value: string } }): void {
  remindDate.value = event.detail.value;
}
function onRemindTime(event: { detail: { value: string } }): void {
  remindTime.value = event.detail.value;
}

function currentDraft() {
  return {
    title: title.value,
    scheduleType: scheduleType.value,
    description: description.value,
    isAllDay: isAllDay.value,
    startDate: startDate.value,
    startTime: startTime.value,
    endDate: endDate.value,
    endTime: endTime.value,
    remind: remind.value,
    remindDate: remindDate.value,
    remindTime: remindTime.value,
  };
}

async function save(): Promise<void> {
  if (saving.value || deleting.value) {
    return;
  }
  const built = buildSchedulePayload(currentDraft());
  if ('error' in built) {
    showToast(built.error);
    return;
  }

  const requestUserId = getUserId();
  saving.value = true;
  try {
    if (!sameScheduleOwner(requestUserId, getUserId())) {
      return;
    }
    await saveOaSchedule({
      id: editId.value || undefined,
      ...built.payload,
    });
    if (!sameScheduleOwner(requestUserId, getUserId())) {
      return;
    }
    showToast(editId.value ? '已保存' : '已记下', 'success');
    markFormPristine();
    navigateBack();
  } catch (error) {
    if (error instanceof StaleApiError) {
      return;
    }
    toastError(error, '日程保存失败');
  } finally {
    saving.value = false;
  }
}

async function remove(): Promise<void> {
  if (!editId.value || saving.value || deleting.value) {
    return;
  }
  const confirmed = await showConfirm('删除后不能恢复。', '删除日程');
  if (!confirmed) {
    return;
  }
  const requestUserId = getUserId();
  deleting.value = true;
  try {
    if (!sameScheduleOwner(requestUserId, getUserId())) {
      return;
    }
    await deleteOaSchedule(editId.value);
    if (!sameScheduleOwner(requestUserId, getUserId())) {
      return;
    }
    showToast('已删除', 'success');
    markFormPristine();
    navigateBack();
  } catch (error) {
    if (error instanceof StaleApiError) {
      return;
    }
    toastError(error, '日程删除失败');
  } finally {
    deleting.value = false;
  }
}

onLoad(async (options) => {
  editId.value = String(options?.id ?? '');
  uni.setNavigationBarTitle({ title: editId.value ? '编辑日程' : '新建日程' });
  markFormPristine();
  if (!editId.value) {
    return;
  }

  const requestUserId = getUserId();
  loading.value = true;
  try {
    const rows = await listOaSchedules();
    if (!sameScheduleOwner(requestUserId, getUserId())) {
      return;
    }
    const row = rows.find((item) => item.id === editId.value);
    if (!row) {
      showToast('日程不存在');
      navigateBack();
      return;
    }
    title.value = row.title;
    scheduleType.value = row.scheduleType;
    description.value = row.description ?? '';
    isAllDay.value = row.isAllDay;
    const start = splitDateTime(row.startAt);
    const end = splitDateTime(row.endAt);
    startDate.value = start.date;
    startTime.value = row.isAllDay ? '09:00' : start.time;
    endDate.value = end.date;
    endTime.value = row.isAllDay ? '10:00' : end.time;
    if (row.remindAt) {
      const remindAt = splitDateTime(row.remindAt);
      remind.value = true;
      remindDate.value = remindAt.date;
      remindTime.value = remindAt.time;
    }
    markFormPristine();
  } catch (error) {
    if (!(error instanceof StaleApiError)) {
      toastError(error, '日程加载失败');
      navigateBack();
    }
  } finally {
    loading.value = false;
  }
});
</script>

<style lang="scss" scoped>
.form {
  min-height: 100vh;
  padding: $hui-spacing-sm $hui-gap-page-x calc($hui-spacing-xl + env(safe-area-inset-bottom));
  background: $hui-bg-color-page;
}

.hint {
  padding: $hui-spacing-lg 0;
  font-size: $hui-font-size-sm;
  text-align: center;
  color: $hui-text-color-secondary;
}

.panel {
  padding: $hui-spacing-base;
  background: $hui-bg-color;
  border-radius: $hui-radius-lg;
}

.field {
  margin-bottom: $hui-spacing-base;

  &__label {
    display: block;
    margin-bottom: $hui-spacing-xs;
    font-size: $hui-font-size-sm;
    line-height: 40rpx;
    color: $hui-text-color-secondary;
  }

  &__picker {
    display: flex;
    align-items: center;
    min-height: $hui-tap-height;
    padding: 0 $hui-spacing-base;
    background: $hui-fill;
    border-radius: $hui-radius-btn;
  }

  &__picker-value,
  &__input {
    font-size: $hui-font-size-md;
    color: $hui-text-color;
  }

  &__input {
    height: $hui-tap-height;
    padding: 0 $hui-spacing-base;
    background: $hui-fill;
    border-radius: $hui-radius-btn;
  }

  &__textarea {
    width: 100%;
    height: 200rpx;
    padding: $hui-spacing-sm $hui-spacing-base;
    box-sizing: border-box;
    font-size: $hui-font-size-md;
    line-height: 44rpx;
    background: $hui-fill;
    border-radius: $hui-radius-btn;
    color: $hui-text-color;
  }

  &__count {
    display: block;
    margin-top: 4rpx;
    font-size: $hui-font-size-xs;
    text-align: right;
    color: $hui-text-color-secondary;
  }
}

.choices {
  display: flex;
  gap: $hui-spacing-sm;
}

.pickers {
  display: flex;
  gap: $hui-spacing-sm;

  picker {
    flex: 1;
  }

  &--follow {
    margin-top: $hui-spacing-sm;
  }
}

.save,
.remove {
  margin-top: $hui-spacing-lg;
  height: 96rpx;
  line-height: 96rpx;
  font-size: $hui-font-size-md;
  font-weight: $hui-font-weight-semibold;
  border-radius: $hui-radius-btn;

  &::after {
    border: none;
  }
}

.save {
  letter-spacing: 4rpx;
  color: $hui-text-color-inverse;
  background-color: $hui-color-primary;

  &[disabled] {
    color: $hui-text-color-inverse;
    background-color: $hui-color-primary-dark;
  }
}

.remove {
  color: $hui-color-danger;
  background: $hui-bg-color;
}
</style>
