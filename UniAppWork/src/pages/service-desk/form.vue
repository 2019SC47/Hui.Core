<template>
  <view class="form">
    <view class="panel">
      <view class="field">
        <text class="field__label">标题</text>
        <input
          v-model="title"
          class="field__input"
          placeholder="一句话说明需要什么协助"
          :maxlength="TITLE_MAX"
        />
        <text class="field__count">{{ title.length }}/{{ TITLE_MAX }}</text>
      </view>

      <view class="field">
        <text class="field__label">情况说明</text>
        <textarea
          v-model="description"
          class="field__textarea"
          placeholder="补充背景、发生时间和期望的处理方式（选填）"
          :maxlength="DESCRIPTION_MAX"
        />
        <text class="field__count">{{ description.length }}/{{ DESCRIPTION_MAX }}</text>
      </view>
    </view>

    <text class="tip">提交后由服务台管理员指派处理人，处理进展在工单详情查看。</text>

    <button class="save" hover-class="hui-press-dark" :disabled="saving" @tap="save">
      {{ saving ? '提交中' : '提交工单' }}
    </button>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { createServiceDeskRequest } from '@/api/serviceDesk';
import { navigateBack } from '@/utils/navigate';
import { showToast, toastError } from '@/utils/ui';
import { useFormGuard, formIsDirty } from '@/composables/use-form-guard';

/**
 * 服务工单录入：commandId 在进入页面时生成，提交失败后保留同一值重试。
 * 服务端按 commandId 幂等，网络不确定时重试不会重复建单。
 */

const TITLE_MAX = 200;
const DESCRIPTION_MAX = 2000;

const title = ref('');
const description = ref('');
const saving = ref(false);
let commandId = '';

const formSnapshot = () => JSON.stringify([title.value, description.value]);
let formInitial = '[]';

useFormGuard(() => formInitial !== '[]' && formIsDirty(formSnapshot(), [formInitial]));

async function save(): Promise<void> {
  if (saving.value) {
    return;
  }
  if (!title.value.trim()) {
    showToast('请填写标题');
    return;
  }

  saving.value = true;
  try {
    const result = await createServiceDeskRequest({
      commandId,
      title: title.value.trim(),
      description: description.value.trim() || undefined,
    });
    if (result.replayed) {
      // 同一命令此前其实已建单成功（例如上次请求超时），这里只是确认，不再重复创建。
      showToast('该工单此前已提交', 'success');
    } else {
      showToast('已提交工单', 'success');
    }
    navigateBack();
  } catch (error) {
    toastError(error, '提交失败');
  } finally {
    saving.value = false;
  }
}

onLoad(() => {
  commandId = newCommandId();
  formInitial = formSnapshot();
});

function newCommandId(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const rand = (Math.random() * 16) | 0;
    const value = ch === 'x' ? rand : (rand & 0x3) | 0x8;
    return value.toString(16);
  });
}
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
    height: 240rpx;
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

.tip {
  display: block;
  margin-top: $hui-spacing-sm;
  font-size: $hui-font-size-xs;
  line-height: 36rpx;
  color: $hui-text-color-secondary;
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
