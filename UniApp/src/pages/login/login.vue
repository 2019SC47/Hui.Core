<template>
  <view class="page">
    <view class="brand">
      <text class="brand__name">Hui</text>
      <text class="brand__slogan">博客 · 论坛 · 动态，一个账号</text>
    </view>

    <view class="form">
      <view class="field" :class="{ 'field--active': focused === 'account' }">
        <text class="field__label">账号</text>
        <input
          v-model="account"
          class="field__input"
          placeholder="账号或登录名"
          :maxlength="64"
          :adjust-position="true"
          @focus="focused = 'account'"
          @blur="focused = ''"
        />
      </view>

      <view class="field" :class="{ 'field--active': focused === 'password' }">
        <text class="field__label">密码</text>
        <input
          v-model="password"
          class="field__input"
          password
          placeholder="请输入密码"
          :maxlength="128"
          @focus="focused = 'password'"
          @blur="focused = ''"
        />
      </view>

      <button
        class="submit"
        hover-class="hui-press-dark"
        :loading="submitting"
        :disabled="submitting"
        @tap="submit"
      >
        {{ submitting ? '登录中' : '登 录' }}
      </button>

      <view class="switch">
        <text class="switch__text">还没有账号？</text>
        <text class="switch__link" hover-class="hui-press" @tap="toRegister">注册</text>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { ApiError } from '@/api/types';
import { useAuthStore } from '@/stores/auth';
import { navigateTo, navigateBack } from '@/utils/navigate';
import { showToast, toastError } from '@/utils/ui';

const authStore = useAuthStore();

const account = ref(authStore.account);
const password = ref('');
const submitting = ref(false);
const redirectUrl = ref('');
/** 只做视觉焦点态：小程序里 input 伪类拿不到，用 focus/blur 记当前字段。 */
const focused = ref('');

onLoad((options) => {
  const target = options?.redirect;
  redirectUrl.value = target ? decodeURIComponent(String(target)) : '';
});

function afterLogin(): void {
  if (redirectUrl.value) {
    uni.reLaunch({ url: redirectUrl.value });
    return;
  }

  navigateBack();
}

/** 注册页沿用同一个 redirect，注册成功（即已登录）后回到原本要去的页面。 */
function toRegister(): void {
  const query = redirectUrl.value ? `?redirect=${encodeURIComponent(redirectUrl.value)}` : '';
  navigateTo(`/pages/login/register${query}`);
}

async function submit(): Promise<void> {
  const loginAccount = account.value.trim();
  if (!loginAccount || !password.value) {
    showToast('请输入账号和密码');
    return;
  }

  submitting.value = true;

  try {
    await authStore.login({ account: loginAccount, password: password.value });
    password.value = '';
    showToast('登录成功', 'success');
    afterLogin();
  } catch (error) {
    // Core 对账号不存在、密码错误、账号停用统一返回 401，不区分具体原因。
    if (error instanceof ApiError && error.status === 401) {
      showToast('账号或密码错误');
    } else {
      toastError(error, '登录失败');
    }
  } finally {
    submitting.value = false;
  }
}
</script>

<style lang="scss" scoped>
.page {
  padding: 0 $hui-gap-page-x $hui-spacing-xl;
}

.brand {
  display: flex;
  flex-direction: column;
  padding: $hui-spacing-xxl 0 $hui-spacing-lg;

  &__name {
    font-size: $hui-font-size-title;
    font-weight: $hui-font-weight-semibold;
    line-height: $hui-line-height-tight;
    color: $hui-text-color;
  }

  &__slogan {
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }
}

.form {
  padding: $hui-spacing-sm $hui-spacing-md $hui-spacing-md;
  background-color: $hui-bg-color;
  border: $hui-hairline;
  border-radius: $hui-radius-lg;
}

.field {
  display: flex;
  flex-direction: row;
  align-items: center;
  min-height: $hui-tap-height;
  padding: $hui-spacing-sm 0;
  border-bottom: 2rpx solid $hui-border-color;

  &--active {
    border-bottom-color: $hui-color-primary;

    .field__label {
      color: $hui-color-primary-text;
    }
  }

  &__label {
    width: 160rpx;
    font-size: $hui-font-size-base;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color;
  }

  &__input {
    flex: 1;
    height: $hui-tap-height;
    font-size: $hui-font-size-base;
    color: $hui-text-color;
  }
}

.submit {
  margin-top: $hui-spacing-lg;
  height: $hui-tap-height;
  line-height: $hui-tap-height;
  font-size: $hui-font-size-md;
  font-weight: $hui-font-weight-medium;
  letter-spacing: 4rpx;
  color: $hui-text-color-inverse;
  background-color: $hui-color-primary;
  border-radius: $hui-radius-pill;

  &::after {
    border: none;
  }

  &[disabled] {
    color: $hui-text-color-inverse;
    background-color: $hui-color-primary-dark;
  }
}

.switch {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: center;
  min-height: $hui-tap-height;
  margin-top: $hui-spacing-xs;

  &__text {
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }

  &__link {
    margin-left: $hui-spacing-xs;
    font-size: $hui-font-size-sm;
    font-weight: $hui-font-weight-medium;
    color: $hui-color-primary-text;
  }
}
</style>
