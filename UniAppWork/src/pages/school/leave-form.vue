<template>
  <view class="form">
    <view class="panel">
      <view class="field">
        <text class="field__label">请假类型</text>
        <picker mode="selector" :range="typeLabels" :value="typeIndex" @change="onTypeChange">
          <view class="field__picker" hover-class="hui-press">
            <text class="field__picker-value">{{ typeLabels[typeIndex] }}</text>
            <view class="hui-icon is-xs hui-icon--chevron-down" />
          </view>
        </picker>
      </view>

      <view class="field">
        <text class="field__label">开始日期</text>
        <picker mode="date" :value="startDate" @change="onStartDate">
          <view class="field__picker" hover-class="hui-press">
            <text class="field__picker-value">{{ startDate || '选择日期' }}</text>
          </view>
        </picker>
      </view>

      <view class="field">
        <text class="field__label">结束日期</text>
        <picker mode="date" :value="endDate" @change="onEndDate">
          <view class="field__picker" hover-class="hui-press">
            <text class="field__picker-value">{{ endDate || '选择日期' }}</text>
          </view>
        </picker>
      </view>

      <view class="field">
        <text class="field__label">请假事由</text>
        <textarea v-model="reason" class="field__textarea" placeholder="请填写请假事由" :maxlength="1000" />
        <text class="field__count">{{ reason.length }}/1000</text>
      </view>
    </view>

    <button class="save" hover-class="hui-press-dark" :disabled="saving" @tap="save">
      {{ saving ? '提交中' : '提交申请' }}
    </button>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { createStudentLeave, SCHOOL_LEAVE_TYPES, SCHOOL_LEAVE_TYPE_TEXT } from '@/api/school';
import { navigateBack } from '@/utils/navigate';
import { showToast, toastError } from '@/utils/ui';
import { useFormGuard, formIsDirty } from '@/composables/use-form-guard';

/** 学生请假申请：提交即进入待审批（PENDING），不设草稿态。 */

const typeKeys = Object.keys(SCHOOL_LEAVE_TYPE_TEXT);
const typeLabels = Object.values(SCHOOL_LEAVE_TYPE_TEXT);
const typeIndex = ref(typeKeys.indexOf(SCHOOL_LEAVE_TYPES.personal));

const schoolId = ref('');
const startDate = ref('');
const endDate = ref('');
const reason = ref('');
const saving = ref(false);

const formSnapshot = () => JSON.stringify([typeIndex.value, startDate.value, endDate.value, reason.value]);
let formInitial = '[]';

function today(): string {
  const now = new Date();
  const pad = (value: number) => (value < 10 ? `0${value}` : String(value));
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

useFormGuard(() => formInitial !== '[]' && formIsDirty(formSnapshot(), [formInitial]));

function onTypeChange(event: { detail: { value: number | string } }): void {
  typeIndex.value = Number(event.detail.value);
}

function onStartDate(event: { detail: { value: string } }): void {
  startDate.value = event.detail.value;
  if (!endDate.value || endDate.value < startDate.value) {
    endDate.value = startDate.value;
  }
}

function onEndDate(event: { detail: { value: string } }): void {
  endDate.value = event.detail.value;
}

async function save(): Promise<void> {
  if (saving.value) {
    return;
  }
  if (!startDate.value || !endDate.value) {
    showToast('请选择请假日期');
    return;
  }
  if (endDate.value < startDate.value) {
    showToast('结束日期不能早于开始日期');
    return;
  }
  if (!reason.value.trim()) {
    showToast('请填写请假事由');
    return;
  }

  saving.value = true;
  try {
    await createStudentLeave({
      schoolId: schoolId.value || undefined,
      startDate: startDate.value,
      endDate: endDate.value,
      leaveType: typeKeys[typeIndex.value],
      reason: reason.value.trim(),
    });
    showToast('已提交申请', 'success');
    navigateBack();
  } catch (error) {
    toastError(error, '提交失败');
  } finally {
    saving.value = false;
  }
}

onLoad((options) => {
  schoolId.value = String(options?.schoolId ?? '');
  startDate.value = today();
  endDate.value = today();
  formInitial = formSnapshot();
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
