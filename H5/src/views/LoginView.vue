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

/** 带上 redirect，深链被拦到登录后再去注册，落地目标不丢 */
function toRegister() {
  void router.push({ name: 'register', query: route.query });
}
</script>

<template>
  <div class="login-page">
    <header class="hero hero--brand login-cover">
      <div class="hero__body login-cover__body">
        <h1 class="login-title">PEMS</h1>
        <p class="login-sub">登录后开始使用社区</p>
      </div>
    </header>

    <main class="sheet login-sheet">
      <van-form @submit="onSubmit">
        <div class="field">
          <label class="field__label" for="login-account">账号</label>
          <div class="field-box">
            <van-icon name="contact" class="field-box__icon" />
            <van-field
              id="login-account"
              v-model="form.account"
              class="field-box__input"
              name="account"
              placeholder="账号或登录名"
              autocomplete="username"
              clearable
            />
          </div>
        </div>
        <div class="field">
          <label class="field__label" for="login-password">密码</label>
          <div class="field-box">
            <van-icon name="lock" class="field-box__icon" />
            <van-field
              id="login-password"
              v-model="form.password"
              class="field-box__input"
              type="password"
              name="password"
              placeholder="请输入密码"
              autocomplete="current-password"
            />
          </div>
        </div>
        <div class="login-actions">
          <van-button
            block
            type="primary"
            native-type="submit"
            :loading="submitting"
            loading-text="登录中..."
          >
            登录
          </van-button>
          <button type="button" class="login-switch" @click="toRegister">没有账号？注册</button>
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

/* 大封面占屏约四成，文案贴底，表单卡片上提压住封面下沿 */
.login-cover {
  display: flex;
  align-items: flex-end;
  min-height: 38vh;
  padding: max(56px, 10vh) var(--h5-gap-lg) 60px;
}

.login-title {
  margin: 0;
  font-size: 32px;
  font-weight: 600;
  letter-spacing: 1px;
  line-height: 42px;
}

.login-sub {
  margin: var(--h5-gap-sm) 0 0;
  color: rgb(255 255 255 / 82%);
  font-size: 14px;
  line-height: 22px;
}

.login-sheet {
  margin-top: -34px;
  padding: var(--h5-gap-lg);
}

.field {
  margin-bottom: var(--h5-gap-md);
}

/* 常驻标签：placeholder 只作示例，输入后仍能认出字段含义 */
.field__label {
  display: block;
  margin-bottom: var(--h5-gap-xs);
  color: var(--h5-text-secondary);
  font-size: 13px;
  line-height: 18px;
}

.field-box {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-sm);
  padding: 0 var(--h5-gap-md);
  background: var(--h5-fill);
  border-radius: var(--h5-radius-btn);
}

/* 内描边聚焦，不改变盒尺寸 */
.field-box:focus-within {
  box-shadow: inset 0 0 0 1px var(--h5-primary);
}

.field-box__icon {
  flex: none;
  color: var(--h5-text-tertiary);
  font-size: 18px;
}

.field-box__input {
  --van-cell-vertical-padding: 14px;
  --van-cell-horizontal-padding: 0;
  --van-cell-background: transparent;

  flex: 1;
  min-width: 0;
}

.field-box__input::after {
  display: none;
}

.field-box__input :deep(.van-field__control) {
  font-size: 15px;
}

.login-actions {
  margin-top: var(--h5-gap-xl);
}

.login-switch {
  display: block;
  width: 100%;
  min-height: 44px;
  margin-top: var(--h5-gap-xs);
  border: 0;
  background: transparent;
  color: var(--h5-primary);
  font: inherit;
  font-size: 14px;
  text-align: center;
}

.login-switch:active {
  background: var(--h5-fill);
}
</style>
