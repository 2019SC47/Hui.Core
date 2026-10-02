<template>
  <view class="state-block">
    <view v-if="state === 'loading'" class="state-block__hint">
      <view class="state-block__spinner" />
      <text class="state-block__text">{{ loadingText }}</text>
    </view>

    <view v-else-if="state === 'error'" class="state-block__hint">
      <text class="state-block__title state-block__title--error">{{ errorText }}</text>
      <text class="state-block__text">网络或权限异常，可以重试一次</text>
      <view class="state-block__action" hover-class="hui-press" @tap="emit('retry')">{{ retryText }}</view>
    </view>

    <view v-else-if="state === 'empty'" class="state-block__hint">
      <text class="state-block__title">{{ emptyText }}</text>
      <text v-if="emptyHint" class="state-block__text">{{ emptyHint }}</text>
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
    /** 空态的补充说明，例如「点击右下角发布第一条」；没有就只显示主句。 */
    emptyHint?: string;
    errorText?: string;
    /** 重试按钮文案：默认「重新加载」，结算页这类只重算的场景写「重新试算」。 */
    retryText?: string;
  }>(),
  {
    state: 'ready',
    loadingText: '加载中',
    emptyText: '暂无数据',
    emptyHint: '',
    errorText: '加载失败',
    retryText: '重新加载',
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
    padding: 120rpx $hui-spacing-lg;
  }

  &__spinner {
    width: 44rpx;
    height: 44rpx;
    margin-bottom: $hui-spacing-sm;
    border: 4rpx solid $hui-border-color;
    border-top-color: $hui-color-primary;
    border-radius: 50%;
    animation: state-block-spin 0.8s linear infinite;
  }

  &__title {
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color;

    &--error {
      color: $hui-color-danger;
    }
  }

  &__text {
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }

  &__action {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: $hui-tap-height;
    margin-top: $hui-spacing-md;
    padding: 0 $hui-spacing-lg;
    font-size: $hui-font-size-base;
    color: $hui-color-primary;
    background: $hui-bg-color;
    border: 2rpx solid $hui-color-primary-border;
    border-radius: $hui-radius-pill;
  }
}

@keyframes state-block-spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
