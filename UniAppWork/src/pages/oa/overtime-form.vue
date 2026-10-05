<template>
  <view class="form">
    <view class="panel">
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
        <text class="field__label">时长（按起止时间自动计算）</text>
        <view class="field__picker is-static">
          <text class="field__picker-value" :class="{ 'is-empty': !durationMinutes }">
            {{ durationText }}
          </text>
        </view>
      </view>

      <view class="field">
        <text class="field__label">结算方式</text>
        <picker mode="selector" :range="settlementLabels" :value="settlementIndex" @change="onSettlementChange">
          <view class="field__picker" hover-class="hui-press">
            <text class="field__picker-value">{{ settlementLabels[settlementIndex] }}</text>
            <view class="hui-icon is-xs hui-icon--chevron-down" />
          </view>
        </picker>
      </view>

      <view class="field">
        <text class="field__label">加班事由</text>
        <textarea
          v-model="reason"
          class="field__textarea"
          placeholder="请填写加班事由"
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
import { getOaOvertime, saveOaOvertime, OA_OVERTIME_SETTLEMENT_TEXT, OA_OVERTIME_SETTLEMENT_TYPES } from '@/api/oa';
import { navigateBack } from '@/utils/navigate';
import { showToast, toastError } from '@/utils/ui';
import { useFormGuard, formIsDirty } from '@/composables/use-form-guard';

const editId = ref('');
const revision = ref(0);

const startDate = ref('');
const startTime = ref('18:00');
const endDate = ref('');
const endTime = ref('21:00');

const settlementKeys = Object.keys(OA_OVERTIME_SETTLEMENT_TEXT);
const settlementLabels = Object.values(OA_OVERTIME_SETTLEMENT_TEXT);
const settlementIndex = ref(settlementKeys.indexOf(OA_OVERTIME_SETTLEMENT_TYPES.timeOff));

const reason = ref('');
const saving = ref(false);

const formSnapshot = () => JSON.stringify([startDate.value, startTime.value, endDate.value, endTime.value, settlementIndex.value, reason.value]);
let formInitial = '[]';
/** 编辑态装载完成（或新建默认值就位）后调用，之后用户改动才算脏。 */
function markFormPristine(): void {
  formInitial = formSnapshot();
}
useFormGuard(() => formInitial !== '[]' && formIsDirty(formSnapshot(), [formInitial]));


const savingText = computed(() => (editId.value ? '保存修改' : '保存草稿'));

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

function onSettlementChange(event: { detail: { value: number | string } }): void {
  settlementIndex.value = Number(event.detail.value);
}

function composeDateTime(date: string, time: string): string {
  return `${date}T${time}:00`;
}

/** 时长由起止时间推导，避免与服务端「时长不能超过申请时间范围」的校验冲突。 */
const durationMinutes = computed(() => {
  if (!startDate.value || !endDate.value) {
    return 0;
  }
  const start = new Date(composeDateTime(startDate.value, startTime.value)).getTime();
  const end = new Date(composeDateTime(endDate.value, endTime.value)).getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
    return 0;
  }
  return Math.round((end - start) / 60000);
});

const durationText = computed(() => {
  if (!durationMinutes.value) {
    return '请先选择起止时间';
  }
  return `${Math.floor(durationMinutes.value / 60)} 小时 ${durationMinutes.value % 60} 分`;
});

async function save(): Promise<void> {
  if (saving.value) {
    return;
  }
  if (!startDate.value || !endDate.value) {
    showToast('请选择加班时段');
    return;
  }
  if (!durationMinutes.value) {
    showToast('结束时间必须晚于开始时间');
    return;
  }
  if (!reason.value.trim()) {
    showToast('请填写加班事由');
    return;
  }

  saving.value = true;
  try {
    await saveOaOvertime({
      id: editId.value || undefined,
      startAt: composeDateTime(startDate.value, startTime.value),
      endAt: composeDateTime(endDate.value, endTime.value),
      durationMinutes: durationMinutes.value,
      settlementType: settlementKeys[settlementIndex.value],
      reason: reason.value.trim(),
      expectedRevision: revision.value,
    });
    showToast(editId.value ? '已保存' : '草稿已保存', 'success');
    navigateBack();
  } catch (error) {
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
    const row = await getOaOvertime(editId.value);
    revision.value = row.revision;
    startDate.value = row.startAt.slice(0, 10);
    startTime.value = row.startAt.slice(11, 16);
    endDate.value = row.endAt.slice(0, 10);
    endTime.value = row.endAt.slice(11, 16);
    settlementIndex.value = Math.max(settlementKeys.indexOf(row.settlementType), 0);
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

    &.is-static {
      opacity: 0.85;
    }
  }

  &__picker-value {
    font-size: $hui-font-size-md;
    color: $hui-text-color;

    &.is-empty {
      color: $hui-text-color-secondary;
    }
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
