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
const showPwd = ref(false);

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
    <header class="login-cover cover-grad--dusk">
      <div class="login-cover__body">
        <p class="login-brand">PEMS</p>
        <h1 class="login-slogan">在这里<br />收集你的世界</h1>
      </div>
    </header>

    <main class="login-sheet">
      <van-form @submit="onSubmit">
        <div class="login-box">
          <van-field
            v-model="form.account"
            class="login-field"
            name="account"
            placeholder="请输入账号或邮箱"
            autocomplete="username"
            clearable
            left-icon="contact"
          />
          <div class="login-box__line" />
          <van-field
            v-model="form.password"
            class="login-field"
            name="password"
            :type="showPwd ? 'text' : 'password'"
            placeholder="请输入密码"
            autocomplete="current-password"
            left-icon="lock"
          >
            <template #right-icon>
              <van-icon
                class="login-eye"
                :name="showPwd ? 'eye-o' : 'closed-eye'"
                @click="showPwd = !showPwd"
              />
            </template>
          </van-field>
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
          <button type="button" class="login-switch" @click="toRegister">没有账号？立即注册</button>
          <!-- Core 没有验证码找回端点，不给伪造的「忘记密码」入口 -->
          <p class="login-hint">忘记密码请联系管理员重置</p>
        </div>
      </van-form>
    </main>
  </div>
</template>

<style scoped>
.login-page {
  display: flex;
  flex-direction: column;
  min-height: 100%;
  background: var(--h5-bg);
}

/* 渐变封面占屏约 46%，文案贴底；表单面板上提压住封面下沿 */
.login-cover {
  display: flex;
  align-items: flex-end;
  min-height: 46vh;
  padding: calc(env(safe-area-inset-top) + 24px) var(--h5-gap-lg) 64px;
}

.login-cover__body {
  width: 100%;
}

.login-brand {
  margin: 0 0 var(--h5-gap-md);
  color: rgb(255 255 255 / 78%);
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 4px;
}

.login-slogan {
  margin: 0;
  color: #fff;
  font-size: 30px;
  font-weight: 700;
  letter-spacing: 3px;
  line-height: 42px;
  text-shadow: 0 2px 12px rgb(0 0 0 / 32%);
}

.login-sheet {
  position: relative;
  z-index: 1;
  flex: 1;
  margin-top: -28px;
  padding: 28px var(--h5-gap-lg) calc(var(--h5-gap-xl) + env(safe-area-inset-bottom));
  background: var(--h5-card);
  border-radius: 24px 24px 0 0;
}

/* 两个输入框共用一个圆角浅底容器，中间一条细分割线 */
.login-box {
  overflow: hidden;
  padding: 0 var(--h5-gap-md);
  background: var(--h5-fill);
  border-radius: var(--h5-radius-card);
}

.login-field {
  --van-cell-vertical-padding: 15px;
  --van-cell-horizontal-padding: 0;
  --van-cell-background: transparent;
}

.login-field :deep(.van-field__left-icon) {
  margin-right: var(--h5-gap-sm);
  color: var(--h5-text-tertiary);
  font-size: 18px;
}

.login-field :deep(.van-field__control) {
  font-size: 15px;
}

.login-field::after {
  display: none;
}

.login-box__line {
  height: 1px;
  margin-left: 26px;
  background: var(--h5-border);
}

.login-eye {
  flex: none;
  padding-left: var(--h5-gap-sm);
  color: var(--h5-text-tertiary);
  font-size: 18px;
}

.login-actions {
  margin-top: var(--h5-gap-xl);
}

.login-switch {
  display: block;
  width: 100%;
  min-height: 44px;
  margin-top: var(--h5-gap-sm);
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

.login-hint {
  margin: 0;
  color: var(--h5-text-tertiary);
  font-size: 12px;
  line-height: 18px;
  text-align: center;
}
</style>
