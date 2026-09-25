<template>
  <view class="time-split">
    <view class="time-split__line" />
    <text class="time-split__text">{{ label }}</text>
    <view class="time-split__line" />
  </view>
</template>

<script setup lang="ts">
defineProps<{ label: string }>();
</script>

<style lang="scss" scoped>
/* 列表按天/按时段分组时用，替代一行孤零零的时间文字 */
.time-split {
  display: flex;
  align-items: center;
  padding: $hui-spacing-sm $hui-spacing-lg 0;

  &__line {
    flex: 1;
    height: 2rpx;
    background-color: $hui-border-color;
  }

  &__text {
    padding: 0 $hui-spacing-base;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }
}
</style>
