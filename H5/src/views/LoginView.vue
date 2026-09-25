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
    <header class="cover login-cover">
      <h1 class="hero-title">PEMS</h1>
      <p class="hero-sub">登录后开始使用社区</p>
    </header>

    <main class="sheet login-sheet">
      <h2 class="login-caption">登录</h2>
      <van-form @submit="onSubmit">
        <van-field
          v-model="form.account"
          class="field-line"
          name="account"
          placeholder="账号或登录名"
          autocomplete="username"
          clearable
        />
        <van-field
          v-model="form.password"
          class="field-line field-line--last"
          type="password"
          name="password"
          placeholder="请输入密码"
          autocomplete="current-password"
        />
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
    </main>
  </div>
</template>

<style scoped>
.login-page {
  min-height: 100%;
  padding-bottom: calc(var(--h5-gap-xl) + env(safe-area-inset-bottom));
  background: var(--h5-bg);
}

.login-cover {
  padding-top: max(80px, 16vh);
}

.login-caption {
  margin: 0 0 var(--h5-gap-lg);
  font-size: 20px;
  font-weight: 600;
  line-height: 28px;
}

.field-line--last {
  margin-bottom: var(--h5-gap-xs);
}

.login-sheet :deep(.van-field__control) {
  font-size: 15px;
}

.login-actions {
  margin-top: var(--h5-gap-xl);
}
</style>
