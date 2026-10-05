<template>
  <view class="form">
    <view class="panel">
      <view class="field">
        <text class="field__label">假期类型</text>
        <picker mode="selector" :range="typeLabels" :value="typeIndex" @change="onTypeChange">
          <view class="field__picker" hover-class="hui-press">
            <text class="field__picker-value">{{ typeLabels[typeIndex] }}</text>
            <view class="hui-icon is-xs hui-icon--chevron-down" />
          </view>
        </picker>
      </view>

      <view class="field">
        <text class="field__label">开始</text>
        <view class="pickers">
          <picker mode="date" :value="startDate" @change="onStartDate">
            <view class="field__picker" hover-class="hui-press">
              <text class="field__picker-value">{{ startDate || '选择日期' }}</text>
            </view>
          </picker>
          <picker mode="time" :value="startTime" @change="onStartTime">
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
          <picker mode="time" :value="endTime" @change="onEndTime">
            <view class="field__picker" hover-class="hui-press">
              <text class="field__picker-value">{{ endTime || '时间' }}</text>
            </view>
          </picker>
        </view>
      </view>

      <view class="field">
        <text class="field__label">时长（小时）</text>
        <input
          v-model="durationHours"
          class="field__input"
          type="digit"
          placeholder="如 8 或 0.5"
          :maxlength="10"
        />
      </view>

      <view class="field">
        <text class="field__label">请假事由</text>
        <textarea
          v-model="reason"
          class="field__textarea"
          placeholder="请填写请假事由"
          :maxlength="1000"
        />
        <text class="field__count">{{ reason.length }}/1000</text>
      </view>
    </view>

    <button class="save" hover-class="hui-press-dark" :disabled="saving" @tap="save">
      {{ saving ? '保存中' : savingText }}
    </button>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { getOaLeave, saveOaLeave, OA_LEAVE_TYPES, OA_LEAVE_TYPE_TEXT } from '@/api/oa';
import { navigateBack } from '@/utils/navigate';
import { showToast, toastError } from '@/utils/ui';
import { useFormGuard, formIsDirty } from '@/composables/use-form-guard';
import { ApiError } from '@/api/types';

const editId = ref('');

const typeKeys = Object.keys(OA_LEAVE_TYPE_TEXT);
const typeLabels = Object.values(OA_LEAVE_TYPE_TEXT);
const typeIndex = ref(typeKeys.indexOf(OA_LEAVE_TYPES.personal));

const startDate = ref('');
const startTime = ref('09:00');
const endDate = ref('');
const endTime = ref('18:00');
const durationHours = ref('');
const reason = ref('');
const saving = ref(false);

const formSnapshot = () => JSON.stringify([typeIndex.value, startDate.value, startTime.value, endDate.value, endTime.value, durationHours.value, reason.value]);
let formInitial = '[]';
/** 编辑态装载完成（或新建默认值就位）后调用，之后用户改动才算脏。 */
function markFormPristine(): void {
  formInitial = formSnapshot();
}
useFormGuard(() => formInitial !== '[]' && formIsDirty(formSnapshot(), [formInitial]));


const savingText = computed(() => (editId.value ? '保存修改' : '保存草稿'));

function onTypeChange(event: { detail: { value: number | string } }): void {
  typeIndex.value = Number(event.detail.value);
}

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

function composeDateTime(date: string, time: string): string {
  return `${date}T${time}:00`;
}

async function save(): Promise<void> {
  if (saving.value) {
    return;
  }
  if (!startDate.value || !endDate.value) {
    showToast('请选择请假时段');
    return;
  }
  const start = composeDateTime(startDate.value, startTime.value);
  const end = composeDateTime(endDate.value, endTime.value);
  if (end <= start) {
    showToast('结束时间必须晚于开始时间');
    return;
  }
  const hours = Number(durationHours.value);
  if (!Number.isFinite(hours) || hours <= 0) {
    showToast('请假时长必须大于 0');
    return;
  }
  if (!reason.value.trim()) {
    showToast('请填写请假事由');
    return;
  }

  saving.value = true;
  try {
    await saveOaLeave({
      id: editId.value || undefined,
      leaveType: typeKeys[typeIndex.value],
      startAt: start,
      endAt: end,
      durationHours: hours,
      reason: reason.value.trim(),
    });
    showToast(editId.value ? '已保存' : '草稿已保存', 'success');
    navigateBack();
  } catch (error) {
    // 草稿被并发改动时服务端拒绝，直接透出文案
    if (error instanceof ApiError && error.status === 409) {
      showToast('申请已被修改，请返回刷新');
      return;
    }
    toastError(error, '保存失败');
  } finally {
    saving.value = false;
  }
}

onLoad(async (options) => {
  editId.value = String(options?.id ?? '');
  if (!editId.value) {
    return;
  }
  try {
    const row = await getOaLeave(editId.value);
    typeIndex.value = Math.max(typeKeys.indexOf(row.leaveType), 0);
    startDate.value = row.startAt.slice(0, 10);
    startTime.value = row.startAt.slice(11, 16);
    endDate.value = row.endAt.slice(0, 10);
    endTime.value = row.endAt.slice(11, 16);
    durationHours.value = String(row.durationHours);
    reason.value = row.reason;
    markFormPristine();
  } catch (error) {
    toastError(error, '加载申请失败');
    navigateBack();
  }
});
</script>

<style lang="scss" scoped>
.form {
  min-height: 100vh;
  padding: $hui-spacing-sm $hui-gap-page-x calc($hui-spacing-xl + env(safe-area-inset-bottom));
  background: $hui-bg-color-page;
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
    justify-content: space-between;
    min-height: $hui-tap-height;
    padding: 0 $hui-spacing-base;
    background: $hui-fill;
    border-radius: $hui-radius-btn;
  }

  &__picker-value {
    font-size: $hui-font-size-md;
    color: $hui-text-color;
  }

  &__input {
    height: $hui-tap-height;
    padding: 0 $hui-spacing-base;
    font-size: $hui-font-size-md;
    background: $hui-fill;
    border-radius: $hui-radius-btn;
    color: $hui-text-color;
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

.pickers {
  display: flex;
  gap: $hui-spacing-sm;

  picker {
    flex: 1;
  }
}

.save {
  margin-top: $hui-spacing-lg;
  height: 96rpx;
  line-height: 96rpx;
  font-size: $hui-font-size-md;
  font-weight: $hui-font-weight-semibold;
  letter-spacing: 4rpx;
  color: $hui-text-color-inverse;
  background-color: $hui-color-primary;
  border-radius: $hui-radius-btn;

  &::after {
    border: none;
  }

  &[disabled] {
    color: $hui-text-color-inverse;
    background-color: $hui-color-primary-dark;
  }
}
</style>
