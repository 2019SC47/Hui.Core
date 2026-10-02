<template>
  <view class="notfound">
    <view class="notfound__icon hui-icon hui-icon--doc" />
    <text class="notfound__title">内容不存在或已下架</text>
    <text class="notfound__desc">链接可能已经失效，或者内容已被作者删除。</text>
    <view class="notfound__ops">
      <view class="notfound__ghost" hover-class="hui-press" @tap="goBack">返回上一页</view>
      <view class="notfound__primary" hover-class="hui-press-dark" @tap="goHome">回首页</view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { navigateBack } from '@/utils/navigate';

function goBack(): void {
  navigateBack();
}

/** 首页（推荐流）是 tabBar 页面，普通跳转会被小程序拒绝，只能 switchTab。 */
function goHome(): void {
  uni.switchTab({ url: '/pages/discover/index' });
}
</script>

<style lang="scss" scoped>
.notfound {
  display: flex;
  flex-direction: column;
  align-items: center;
  min-height: 100vh;
  padding: 160rpx $hui-gap-page-x 0;
  background: $hui-bg-color-page;
  box-sizing: border-box;

  &__icon {
    width: 120rpx;
    height: 120rpx;
    opacity: 0.5;
  }

  &__title {
    margin-top: $hui-spacing-lg;
    font-size: $hui-font-size-lg;
    font-weight: $hui-font-weight-semibold;
    color: $hui-text-color;
  }

  &__desc {
    margin-top: $hui-spacing-sm;
    font-size: $hui-font-size-sm;
    line-height: $hui-line-height-base;
    text-align: center;
    color: $hui-text-color-secondary;
  }

  &__ops {
    display: flex;
    flex-direction: row;
    align-items: center;
    width: 100%;
    margin-top: $hui-spacing-xxl;
    gap: $hui-spacing-sm;
  }

  &__ghost {
    display: flex;
    align-items: center;
    justify-content: center;
    flex: 1;
    height: $hui-tap-height;
    font-size: $hui-font-size-base;
    color: $hui-text-color-secondary;
    background: $hui-bg-color;
    border: 2rpx solid $hui-border-color-strong;
    border-radius: $hui-radius-pill;
  }

  &__primary {
    display: flex;
    align-items: center;
    justify-content: center;
    flex: 1;
    height: $hui-tap-height;
    font-size: $hui-font-size-base;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color-inverse;
    background: $hui-color-primary;
    border-radius: $hui-radius-pill;
  }
}
</style>
