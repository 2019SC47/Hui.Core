<template>
  <view class="login">
    <view class="hui-cover login__cover">
      <text class="login__brand">Hui</text>
      <text class="hui-cover__sub login__slogan">博客 · 论坛 · 动态，一个账号</text>
    </view>

    <view class="hui-sheet login__sheet">
      <view class="field">
        <text class="field__label">账号</text>
        <view class="field__box" :class="{ 'field__box--active': focused === 'account' }">
          <view class="hui-icon is-sm field__icon hui-icon--user" />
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
      </view>

      <view class="field">
        <text class="field__label">密码</text>
        <view class="field__box" :class="{ 'field__box--active': focused === 'password' }">
          <view class="hui-icon is-sm field__icon hui-icon--lock" />
          <input
            v-model="password"
            class="field__input"
            password
            placeholder="请输入密码"
            :maxlength="128"
            :adjust-position="true"
            @focus="focused = 'password'"
            @blur="focused = ''"
          />
        </view>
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

      <!-- Core 没有验证码找回端点，这里只给真实可行的路径，不放伪造的「忘记密码」入口 -->
      <text class="hint">忘记密码请联系管理员重置</text>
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
.login {
  min-height: 100vh;
  padding-bottom: calc($hui-spacing-xl + env(safe-area-inset-bottom));
  background: $hui-bg-color-page;

  /* 大封面占屏约三分之一，文案贴底，表单卡片上提压住封面下沿 */
  &__cover {
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
    min-height: 360rpx;
    padding-top: $hui-spacing-xxl;
    padding-bottom: 96rpx;
  }

  &__brand {
    font-size: 64rpx;
    font-weight: $hui-font-weight-semibold;
    line-height: 80rpx;
    letter-spacing: 2rpx;
    color: $hui-text-color-inverse;
  }

  &__slogan {
    margin-top: $hui-spacing-sm;
  }

  &__sheet {
    margin-top: -64rpx;
    padding: $hui-spacing-md;
  }
}

.field {
  margin-bottom: $hui-spacing-base;

  /* 常驻标签：placeholder 只作示例，输入后仍能认出字段含义 */
  &__label {
    display: block;
    margin-bottom: $hui-spacing-xs;
    font-size: $hui-font-size-sm;
    line-height: 40rpx;
    color: $hui-text-color-secondary;
  }

  /* 浅底圆角盒 + 前置图标；聚焦时内描边转主色，不改盒尺寸 */
  &__box {
    display: flex;
    align-items: center;
    min-height: $hui-tap-height;
    padding: 0 $hui-spacing-base;
    background: $hui-fill;
    border: 2rpx solid transparent;
    border-radius: $hui-radius-btn;

    &--active {
      border-color: $hui-color-primary;
    }
  }

  &__icon {
    flex-shrink: 0;
    margin-right: $hui-spacing-sm;
  }

  &__input {
    flex: 1;
    min-width: 0;
    height: $hui-tap-height;
    font-size: $hui-font-size-md;
    color: $hui-text-color;
  }
}

.submit {
  margin-top: $hui-spacing-lg;
  height: 96rpx;
  line-height: 96rpx;
  font-size: $hui-font-size-md;
  font-weight: $hui-font-weight-semibold;
  letter-spacing: 4rpx;
  color: $hui-text-color-inverse;
  background-color: $hui-color-primary;
  border-radius: $hui-radius-btn;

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

.hint {
  display: block;
  margin-top: $hui-spacing-sm;
  font-size: $hui-font-size-xs;
  text-align: center;
  color: $hui-text-color-placeholder;
}
</style>
