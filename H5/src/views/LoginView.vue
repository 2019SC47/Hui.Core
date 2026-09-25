<script setup lang="ts">
import { reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { showToast } from 'vant';

import { useAuthStore } from '@/stores/auth';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();

const form = reactive({ account: '', password: '' });
const submitting = ref(false);

async function onSubmit() {
  if (!form.account.trim()) {
    showToast('请输入账号');
    return;
  }
  if (!form.password) {
    showToast('请输入密码');
    return;
  }
  submitting.value = true;
  try {
    await auth.login(form.account.trim(), form.password);
    const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : '/home';
    await router.replace(redirect);
  } catch {
    // http 层已提示具体错误
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <div class="login-page">
    <header class="login-header">
      <h1 class="login-title">PEMS</h1>
      <p class="login-subtitle">登录后开始使用</p>
    </header>
    <van-form class="login-form" @submit="onSubmit">
      <van-cell-group inset>
        <van-field
          v-model="form.account"
          name="account"
          label="账号"
          placeholder="账号或登录名"
          autocomplete="username"
          clearable
        />
        <van-field
          v-model="form.password"
          type="password"
          name="password"
          label="密码"
          placeholder="请输入密码"
          autocomplete="current-password"
        />
      </van-cell-group>
      <div class="login-actions">
        <van-button
          block
          round
          type="primary"
          native-type="submit"
          :loading="submitting"
          loading-text="登录中..."
        >
          登录
        </van-button>
      </div>
    </van-form>
  </div>
</template>

<style scoped>
.login-page {
  min-height: 100%;
  padding: 0 16px;
  padding-bottom: env(safe-area-inset-bottom);
  background: var(--h5-bg);
}

.login-header {
  padding: calc(24vh - 24px) 8px 32px;
}

.login-title {
  margin: 0;
  font-size: 28px;
  font-weight: 600;
  letter-spacing: 1px;
}

.login-subtitle {
  margin: 8px 0 0;
  color: var(--h5-text-secondary);
  font-size: 14px;
}

.login-actions {
  margin-top: 24px;
}
</style>
