<template>
  <view class="page">
    <view class="env-card">
      <text class="env-card__name">Hui · {{ ENV_NAME }}</text>
      <text class="env-card__url">{{ API_BASE_URL || '未配置 VITE_API_BASE_URL' }}</text>
      <text class="env-card__platform">运行平台：{{ PLATFORM }}</text>
    </view>

    <state-block :state="healthState" error-text="Core 服务不可用" @retry="probeHealth">
      <view class="panel">
        <view class="panel__row">
          <text class="panel__label">服务状态</text>
          <text class="panel__value">{{ healthText }}</text>
        </view>
        <view class="panel__row">
          <text class="panel__label">会话</text>
          <text class="panel__value">{{ authStore.isLogin ? authStore.account : '未登录' }}</text>
        </view>
      </view>
    </state-block>

    <button class="action" @tap="goMine">前往「我的」查看 Token 与登录状态</button>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import { checkHealth } from '@/api/system';
import { API_BASE_URL, ENV_NAME } from '@/config';
import { PLATFORM } from '@/platform';
import { useAuthStore } from '@/stores/auth';
import { switchTab } from '@/utils/navigate';

type BlockState = 'ready' | 'loading' | 'empty' | 'error';

const authStore = useAuthStore();
const healthText = ref('');
const healthState = ref<BlockState>('loading');

async function probeHealth(): Promise<void> {
  healthState.value = 'loading';

  try {
    const result = await checkHealth();
    healthText.value = String(result ?? '').trim() || 'Healthy';
    healthState.value = 'ready';
  } catch (error) {
    healthText.value = '';
    healthState.value = 'error';
    console.warn('[健康检查] 失败', error);
  }
}

function goMine(): void {
  switchTab('/pages/mine/mine');
}

onShow(probeHealth);
</script>

<style lang="scss" scoped>
.page {
  padding: $hui-spacing-base;
}

.env-card {
  padding: $hui-spacing-lg $hui-spacing-base;
  margin-bottom: $hui-spacing-base;
  background-color: $hui-color-primary;
  border-radius: $hui-radius-lg;

  &__name,
  &__url,
  &__platform {
    display: block;
    color: $hui-text-color-inverse;
  }

  &__name {
    font-size: $hui-font-size-title;
    font-weight: bold;
  }

  &__url,
  &__platform {
    margin-top: $hui-spacing-sm;
    font-size: $hui-font-size-sm;
    opacity: 0.85;
  }
}

.panel {
  padding: 0 $hui-spacing-base;
  margin-bottom: $hui-spacing-base;
  background-color: $hui-bg-color;
  border-radius: $hui-radius-base;

  &__row {
    display: flex;
    flex-direction: row;
    justify-content: space-between;
    padding: $hui-spacing-base 0;
    border-bottom: 2rpx solid $hui-border-color;

    &:last-child {
      border-bottom: none;
    }
  }

  &__label {
    font-size: $hui-font-size-base;
    color: $hui-text-color-secondary;
  }

  &__value {
    max-width: 440rpx;
    font-size: $hui-font-size-base;
    color: $hui-text-color;
    text-align: right;
  }
}

.action {
  font-size: $hui-font-size-base;
  color: $hui-color-primary;
  background-color: $hui-bg-color;
  border: 2rpx solid $hui-color-primary;
  border-radius: $hui-radius-base;
}
</style>
