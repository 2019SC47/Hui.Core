<template>
  <view class="mine">
    <view class="hui-cover mine__cover">
      <text class="hui-cover__title">{{ authStore.isLogin ? authStore.account : '未登录' }}</text>
      <text class="hui-cover__sub mine__sub">内部身份 · {{ ENV_TEXT }}</text>
    </view>

    <view class="hui-sheet mine__sheet">
      <view class="info hui-row-line" v-for="row in infoRows" :key="row.label">
        <text class="info__label">{{ row.label }}</text>
        <text class="info__value">{{ row.value || '—' }}</text>
      </view>

      <view v-if="authStore.isLogin" class="actions">
        <button class="actions__btn" hover-class="hui-press" @tap="refreshSession">刷新 Token</button>
        <button class="actions__btn actions__btn--danger" hover-class="hui-press" @tap="logout">
          退出登录
        </button>
      </view>
      <view v-else class="actions">
        <button class="actions__btn" hover-class="hui-press" @tap="gotoLogin()">去登录</button>
      </view>
    </view>

    <text class="mine__version">HuiWork v{{ version }}</text>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import { ENV_NAME } from '@/config';
import { getProfile } from '@/api/user';
import { gotoLogin, relaunchHome } from '@/utils/navigate';
import { showToast, toastError } from '@/utils/ui';
import { useAuthStore } from '@/stores/auth';

const authStore = useAuthStore();

const version = '0.1.0';
const loginName = ref('');
const API_BASE_URL_TEXT = ENV_NAME === 'development' ? '本地代理 /api' : '服务端配置地址';

const ENV_TEXT = computed(() => (ENV_NAME === 'production' ? '生产环境' : ENV_NAME === 'test' ? '测试环境' : '开发环境'));

const infoRows = computed(() => [
  { label: '账号', value: authStore.account },
  { label: '登录名', value: loginName.value },
  { label: '用户 ID', value: authStore.userId },
  { label: 'API 地址', value: API_BASE_URL_TEXT },
]);

onShow(() => {
  if (!authStore.isLogin) {
    loginName.value = '';
    return;
  }

  void getProfile()
    .then((profile) => {
      loginName.value = profile.loginName;
    })
    .catch(() => {
      // 资料拿不到不影响本页，账号信息来自本地会话。
    });
});

async function refreshSession(): Promise<void> {
  const refreshed = await authStore.refresh();
  showToast(refreshed ? '已刷新' : '会话已失效，请重新登录', refreshed ? 'success' : 'error');
}

async function logout(): Promise<void> {
  try {
    await authStore.logout();
    loginName.value = '';
    showToast('已退出登录', 'success');
    relaunchHome();
  } catch (error) {
    toastError(error, '退出失败');
  }
}
</script>

<style lang="scss" scoped>
.mine {
  min-height: 100vh;
  padding-bottom: calc($hui-spacing-xl + env(safe-area-inset-bottom));
  background: $hui-bg-color-page;

  &__cover {
    padding-top: calc($hui-spacing-lg + env(safe-area-inset-top));
    padding-bottom: 96rpx;
  }

  &__sub {
    margin-top: $hui-spacing-xs;
  }

  &__sheet {
    margin-top: -64rpx;
    padding: $hui-spacing-sm $hui-spacing-md;
  }

  &__version {
    display: block;
    margin-top: $hui-spacing-lg;
    font-size: $hui-font-size-xs;
    line-height: 32rpx;
    text-align: center;
    color: $hui-text-color-secondary;
  }
}

.info {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: $hui-spacing-sm;
  min-height: $hui-tap-height;

  &__label {
    flex-shrink: 0;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }

  &__value {
    overflow: hidden;
    font-size: $hui-font-size-sm;
    color: $hui-text-color;
    text-align: right;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.actions {
  display: flex;
  flex-direction: column;
  gap: $hui-spacing-sm;
  margin-top: $hui-spacing-md;

  &__btn {
    margin: 0;
    height: $hui-tap-height;
    line-height: $hui-tap-height;
    font-size: $hui-font-size-md;
    color: $hui-text-color;
    background-color: $hui-fill;
    border-radius: $hui-radius-btn;

    &::after {
      border: none;
    }

    &--danger {
      color: $hui-color-danger;
      background-color: $hui-color-danger-light;
    }
  }
}
</style>
