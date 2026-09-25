<template>
  <view class="page">
    <view class="form">
      <view class="field">
        <text class="field__label">账号</text>
        <input
          v-model="account"
          class="field__input"
          placeholder="账号或登录名"
          :maxlength="64"
          :adjust-position="true"
        />
      </view>

      <view class="field">
        <text class="field__label">密码</text>
        <input v-model="password" class="field__input" password placeholder="请输入密码" :maxlength="64" />
      </view>

      <button class="submit" :loading="submitting" :disabled="submitting" @tap="submit">登录</button>

      <text class="notice">
        登录调用 POST /api/v1/auth/login，返回 JWT Access Token 与一次性 Refresh Token；Token 过期由请求层自动刷新并轮换。
      </text>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { ApiError } from '@/api/types';
import { useAuthStore } from '@/stores/auth';
import { navigateBack } from '@/utils/navigate';
import { showToast, toastError } from '@/utils/ui';

const authStore = useAuthStore();

const account = ref(authStore.account);
const password = ref('');
const submitting = ref(false);
const redirectUrl = ref('');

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
  padding: $hui-spacing-lg $hui-spacing-base;
}

.form {
  padding: $hui-spacing-lg $hui-spacing-base;
  background-color: $hui-bg-color;
  border-radius: $hui-radius-lg;
}

.field {
  display: flex;
  flex-direction: row;
  align-items: center;
  padding: $hui-spacing-base 0;
  border-bottom: 2rpx solid $hui-border-color;

  &__label {
    width: 140rpx;
    font-size: $hui-font-size-base;
    color: $hui-text-color;
  }

  &__input {
    flex: 1;
    font-size: $hui-font-size-base;
    color: $hui-text-color;
  }
}

.submit {
  margin-top: $hui-spacing-lg;
  font-size: $hui-font-size-base;
  color: $hui-text-color-inverse;
  background-color: $hui-color-primary;
  border-radius: $hui-radius-base;
}

.notice {
  display: block;
  margin-top: $hui-spacing-base;
  font-size: $hui-font-size-sm;
  line-height: 1.6;
  color: $hui-text-color-placeholder;
}
</style>
