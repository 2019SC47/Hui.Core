<template>
  <view class="bench">
    <view class="hui-cover bench__cover">
      <view class="hui-cover__row">
        <text class="hui-cover__title">Hui Work</text>
        <text class="hui-cover__sub">{{ ENV_TEXT }}</text>
      </view>
      <text class="hui-cover__sub bench__greeting">{{ greeting }}</text>
    </view>

    <view class="hui-sheet bench__sheet">
      <view v-if="authStore.isLogin" class="who">
        <view class="hui-magnet">
          <view class="hui-icon hui-icon--primary-user" />
        </view>
        <view class="who__meta">
          <text class="who__name">{{ authStore.account }}</text>
          <text class="who__sub">内部身份 · {{ authStore.userId }}</text>
        </view>
      </view>
      <view v-else class="who">
        <view class="hui-magnet hui-magnet--muted">
          <view class="hui-icon hui-icon--user" />
        </view>
        <view class="who__meta">
          <text class="who__name">未登录</text>
          <text class="who__sub">登录后使用生产管理功能</text>
        </view>
        <button class="who__login" hover-class="hui-press" size="mini" @tap="gotoLogin()">去登录</button>
      </view>

      <view class="health hui-row-line">
        <text class="health__label">服务状态</text>
        <view class="health__state" @tap="probeHealth">
          <text class="health__value" :class="{ 'is-ok': health === 'ok', 'is-bad': health === 'down' }">
            {{ HEALTH_TEXT[health] }}
          </text>
          <view class="hui-icon is-xs hui-icon--refresh" />
        </view>
      </view>

      <view class="tiles hui-tile-grid">
        <view v-for="entry in ENTRIES" :key="entry.label" class="hui-tile" hover-class="hui-press">
          <view class="hui-magnet hui-magnet--muted">
            <view class="hui-icon" :class="`hui-icon--${entry.icon}`" />
          </view>
          <text class="hui-tile__label">{{ entry.label }}</text>
        </view>
      </view>
      <text class="bench__hint">待办、审批与现场业务从 UW1 批次起逐步接入</text>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import { checkHealth } from '@/api/system';
import { ENV_NAME } from '@/config';
import { gotoLogin } from '@/utils/navigate';
import { useAuthStore } from '@/stores/auth';

const authStore = useAuthStore();

type HealthState = 'probing' | 'ok' | 'down';

const health = ref<HealthState>('probing');

const ENV_TEXT = computed(() => (ENV_NAME === 'production' ? '生产环境' : ENV_NAME === 'test' ? '测试环境' : '开发环境'));
const greeting = computed(() =>
  authStore.isLogin ? `${authStore.account}，今天也从现场开始` : '生产管理移动工作台'
);

const HEALTH_TEXT: Record<HealthState, string> = {
  probing: '检测中',
  ok: '已连接',
  down: '不可达',
};

/** 工作台首批只做工程隔离验收：入口展示占位，业务能力按批次接入。 */
const ENTRIES = [
  { label: '待办', icon: 'doc' },
  { label: '审批', icon: 'edit' },
  { label: '扫码', icon: 'scan' },
  { label: '通知', icon: 'bell' },
];

async function probeHealth(): Promise<void> {
  health.value = 'probing';
  try {
    await checkHealth();
    health.value = 'ok';
  } catch {
    health.value = 'down';
  }
}

onShow(() => {
  void probeHealth();
});
</script>

<style lang="scss" scoped>
.bench {
  min-height: 100vh;
  padding-bottom: calc($hui-spacing-xl + env(safe-area-inset-bottom));
  background: $hui-bg-color-page;

  &__cover {
    padding-top: calc($hui-spacing-lg + env(safe-area-inset-top));
  }

  &__greeting {
    margin-top: $hui-spacing-sm;
  }

  &__sheet {
    padding: $hui-spacing-md;
  }

  &__hint {
    display: block;
    margin-top: $hui-spacing-sm;
    font-size: $hui-font-size-xs;
    line-height: 36rpx;
    color: $hui-text-color-secondary;
  }
}

.who {
  display: flex;
  align-items: center;
  gap: $hui-spacing-sm;
  margin-bottom: $hui-spacing-md;

  &__meta {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 4rpx;
    min-width: 0;
  }

  &__name {
    overflow: hidden;
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-medium;
    line-height: 44rpx;
    color: $hui-text-color;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__sub {
    overflow: hidden;
    font-size: $hui-font-size-xs;
    line-height: 32rpx;
    color: $hui-text-color-secondary;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__login {
    flex-shrink: 0;
    margin: 0;
    padding: 0 $hui-spacing-base;
    height: 64rpx;
    line-height: 64rpx;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-inverse;
    background-color: $hui-color-primary;
    border-radius: $hui-radius-btn;

    &::after {
      border: none;
    }
  }
}

.health {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: $hui-spacing-sm 0;

  &__label {
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }

  &__state {
    display: flex;
    align-items: center;
    gap: $hui-spacing-xs;
  }

  &__value {
    font-size: $hui-font-size-sm;

    &.is-ok {
      color: $hui-color-success;
    }

    &.is-bad {
      color: $hui-color-danger;
    }
  }
}

.tiles {
  margin-top: $hui-spacing-base;
}
</style>
