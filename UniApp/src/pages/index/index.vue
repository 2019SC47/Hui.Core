<template>
  <view class="page">
    <view class="band">
      <view class="band__head">
        <view class="hui-icon is-md band__logo hui-icon--forum is-inverse" />
        <text class="band__name">开发环境诊断 · {{ ENV_NAME }}</text>
      </view>
      <text class="band__url">{{ API_BASE_URL || '未配置 VITE_API_BASE_URL' }}</text>
      <text class="band__platform">运行平台：{{ PLATFORM }}</text>
    </view>

    <view class="float">
      <state-block :state="healthState" error-text="服务不可用" @retry="probeHealth" empty-text="暂无诊断数据">
        <view class="panel">
          <view class="panel__row">
            <view class="hui-icon is-sm panel__icon hui-icon--refresh" />
            <text class="panel__label">服务状态</text>
            <text class="panel__value">{{ healthText }}</text>
          </view>
          <view class="panel__row">
            <view class="hui-icon is-sm panel__icon hui-icon--user" />
            <text class="panel__label">会话</text>
            <text class="panel__value">{{ authStore.isLogin ? authStore.account : '未登录' }}</text>
          </view>
        </view>
      </state-block>
    </view>

    <view class="entry" hover-class="hui-press" @tap="goMall">
      <view class="hui-glyph is-sm entry__glyph icon-shangcheng" />
      <text class="entry__text">进入商城逛周边</text>
      <view class="hui-icon is-sm entry__arrow hui-icon--chevron-right" />
    </view>

    <view class="entry" hover-class="hui-press" @tap="goSearch">
      <view class="hui-icon is-sm entry__icon hui-icon--search" />
      <text class="entry__text">全站搜索</text>
      <view class="hui-icon is-sm entry__arrow hui-icon--chevron-right" />
    </view>

    <view class="entry" hover-class="hui-press" @tap="goVideo">
      <view class="hui-icon is-sm entry__icon hui-icon--video" />
      <text class="entry__text">看视频发弹幕</text>
      <view class="hui-icon is-sm entry__arrow hui-icon--chevron-right" />
    </view>

    <view class="entry" hover-class="hui-press" @tap="goPodcast">
      <view class="hui-icon is-sm entry__icon hui-icon--audio" />
      <text class="entry__text">听播客专辑与单集</text>
      <view class="hui-icon is-sm entry__arrow hui-icon--chevron-right" />
    </view>

    <view class="entry" hover-class="hui-press" @tap="goMine">
      <view class="hui-icon is-sm entry__icon hui-icon--user" />
      <text class="entry__text">前往「我的」查看 Token 与登录状态</text>
      <view class="hui-icon is-sm entry__arrow hui-icon--chevron-right" />
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import { checkHealth } from '@/api/system';
import { API_BASE_URL, ENV_NAME } from '@/config';
import { PLATFORM } from '@/platform';
import { useAuthStore } from '@/stores/auth';
import { navigateTo, switchTab } from '@/utils/navigate';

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

function goMall(): void {
  navigateTo('/pages/mall/index');
}

function goSearch(): void {
  navigateTo('/pages/search/index');
}

function goPodcast(): void {
  navigateTo('/pages/podcast/index');
}

function goVideo(): void {
  navigateTo('/pages/video/index');
}

function goMine(): void {
  switchTab('/pages/mine/mine');
}

onShow(probeHealth);
</script>

<style lang="scss" scoped>
.page {
  min-height: 100vh;
  padding-bottom: $hui-spacing-xl;
  background: $hui-bg-color-page;
}

/* 纯色品牌带：内容卡片负 margin 上浮形成层次，不做渐变或玻璃效果 */
.band {
  padding: $hui-spacing-xl $hui-gap-page-x $hui-spacing-xxl;
  background: $hui-color-primary;

  &__head {
    display: flex;
    align-items: center;
  }

  &__logo {
    margin-right: $hui-spacing-xs;
  }

  &__name {
    font-size: $hui-font-size-title;
    font-weight: $hui-font-weight-semibold;
    line-height: $hui-line-height-tight;
    color: $hui-text-color-inverse;
  }

  &__url,
  &__platform {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    line-height: $hui-line-height-base;
    color: $hui-text-color-inverse;
    opacity: 0.85;
  }
}

.float {
  margin: -#{$hui-spacing-lg} $hui-gap-page-x 0;
  padding: $hui-spacing-xs $hui-spacing-base;
  background: $hui-bg-color;
  border-radius: $hui-radius-lg;
  box-shadow: $hui-shadow-card;
}

.panel {
  &__row {
    display: flex;
    flex-direction: row;
    align-items: center;
    min-height: $hui-tap-height;
    padding: $hui-spacing-xs 0;
    border-bottom: $hui-hairline;

    &:last-child {
      border-bottom: none;
    }
  }

  &__icon {
    flex-shrink: 0;
    margin-right: $hui-spacing-sm;
  }

  &__label {
    flex-shrink: 0;
    margin-right: $hui-spacing-base;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }

  &__value {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    font-size: $hui-font-size-sm;
    text-align: right;
    color: $hui-text-color;
  }
}

.entry {
  display: flex;
  align-items: center;
  min-height: $hui-tap-height;
  margin: $hui-spacing-sm $hui-gap-page-x 0;
  padding: $hui-spacing-sm $hui-spacing-base;
  background: $hui-bg-color;
  border: $hui-hairline;
  border-radius: $hui-radius-lg;

  &__icon {
    flex-shrink: 0;
    margin-right: $hui-spacing-sm;
  }

  &__glyph {
    flex-shrink: 0;
    margin-right: $hui-spacing-sm;
    color: $hui-color-primary-text;
  }

  &__text {
    flex: 1;
    min-width: 0;
    font-size: $hui-font-size-base;
    font-weight: $hui-font-weight-medium;
    color: $hui-color-primary-text;
  }

  &__arrow {
    flex-shrink: 0;
    margin-left: $hui-spacing-xs;
  }
}
</style>
