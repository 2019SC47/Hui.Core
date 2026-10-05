<template>
  <view v-if="visible" class="sheet" @tap="emit('cancel')">
    <view class="sheet__panel" @tap.stop>
      <text class="sheet__title">{{ title }}</text>
      <textarea
        v-model="text"
        class="sheet__textarea"
        :placeholder="placeholder"
        :maxlength="maxlength"
        :focus="visible"
        auto-height
      />
      <view class="sheet__foot">
        <text class="sheet__count">{{ text.length }}/{{ maxlength }}</text>
        <button class="sheet__btn sheet__btn--ghost" size="mini" hover-class="hui-press" @tap="emit('cancel')">
          取消
        </button>
        <button
          class="sheet__btn sheet__btn--primary"
          size="mini"
          hover-class="hui-press-dark"
          :disabled="submitting"
          @tap="confirm"
        >
          {{ submitting ? '提交中' : confirmText }}
        </button>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';

const props = withDefaults(
  defineProps<{
    visible: boolean;
    title: string;
    placeholder?: string;
    confirmText?: string;
    maxlength?: number;
    submitting?: boolean;
  }>(),
  {
    placeholder: '填写意见（可选）',
    confirmText: '确定',
    maxlength: 500,
    submitting: false,
  }
);

const emit = defineEmits<{ confirm: [text: string]; cancel: [] }>();

const text = ref('');

/** 每次打开都重置输入；确认时把内容交回调用方并清空，由调用方负责关闭。 */
watch(
  () => props.visible,
  (visible) => {
    if (visible) {
      text.value = '';
    }
  }
);

function confirm(): void {
  emit('confirm', text.value.trim());
  text.value = '';
}
</script>

<style lang="scss" scoped>
.sheet {
  position: fixed;
  inset: 0;
  z-index: 9;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  background: rgba(0, 0, 0, 0.45);

  &__panel {
    padding: $hui-spacing-base $hui-gap-page-x;
    padding-bottom: calc(#{$hui-spacing-lg} + env(safe-area-inset-bottom));
    background: $hui-bg-color;
    border-radius: $hui-radius-xl $hui-radius-xl 0 0;
  }

  &__title {
    display: block;
    margin-bottom: $hui-spacing-sm;
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color;
  }

  &__textarea {
    width: 100%;
    min-height: 160rpx;
    padding: $hui-spacing-sm $hui-spacing-base;
    box-sizing: border-box;
    font-size: $hui-font-size-md;
    line-height: 44rpx;
    background: $hui-fill;
    border-radius: $hui-radius-btn;
    color: $hui-text-color;
  }

  &__foot {
    display: flex;
    align-items: center;
    gap: $hui-spacing-sm;
    margin-top: $hui-spacing-base;
  }

  &__count {
    flex: 1;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__btn {
    margin: 0;

    &::after {
      border: none;
    }

    &--ghost {
      color: $hui-text-color-secondary;
      background: $hui-fill;
    }

    &--primary {
      color: $hui-text-color-inverse;
      background: $hui-color-primary;
    }

    &[disabled] {
      opacity: 0.6;
    }
  }
}
</style>
