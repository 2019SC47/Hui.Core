<template>
  <view class="state-block">
    <view v-if="state === 'loading'" class="state-block__hint">
      <view class="state-block__spinner" />
      <text class="state-block__text">{{ loadingText }}</text>
    </view>

    <view v-else-if="state === 'error'" class="state-block__hint">
      <text class="state-block__text state-block__text--error">{{ errorText }}</text>
      <text class="state-block__action" @tap="emit('retry')">重新加载</text>
    </view>

    <view v-else-if="state === 'empty'" class="state-block__hint">
      <text class="state-block__text">{{ emptyText }}</text>
    </view>

    <slot v-else />
  </view>
</template>

<script setup lang="ts">
type BlockState = 'ready' | 'loading' | 'empty' | 'error';

withDefaults(
  defineProps<{
    state?: BlockState;
    loadingText?: string;
    emptyText?: string;
    errorText?: string;
  }>(),
  {
    state: 'ready',
    loadingText: '加载中...',
    emptyText: '暂无数据',
    errorText: '加载失败',
  }
);

const emit = defineEmits<{
  retry: [];
}>();
</script>

<style lang="scss" scoped>
.state-block {
  &__hint {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 80rpx 0;
  }

  &__spinner {
    width: 48rpx;
    height: 48rpx;
    margin-bottom: $hui-spacing-sm;
    border: 4rpx solid $hui-border-color;
    border-top-color: $hui-color-primary;
    border-radius: 50%;
    animation: state-block-spin 0.8s linear infinite;
  }

  &__text {
    font-size: $hui-font-size-base;
    color: $hui-text-color-secondary;

    &--error {
      color: $hui-color-danger;
    }
  }

  &__action {
    margin-top: $hui-spacing-base;
    padding: 12rpx 32rpx;
    font-size: $hui-font-size-base;
    color: $hui-color-primary;
    border: 2rpx solid $hui-color-primary;
    border-radius: $hui-radius-base;
  }
}

@keyframes state-block-spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
