<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { showToast } from 'vant';

import { useNavBack } from '@/composables/useNavBack';
import { useAuthStore } from '@/stores/auth';
import {
  LOGIN_NAME_MAX_LENGTH,
  LOGIN_NAME_MIN_LENGTH,
  NICKNAME_MAX_LENGTH,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  hasRegisterError,
  registerFieldErrors,
  toRegisterPayload,
} from '@/utils/register';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const goBack = useNavBack();

const form = reactive({ loginName: '', password: '', confirmPassword: '', nickname: '' });
const touched = reactive({ loginName: false, password: false, confirmPassword: false, nickname: false });
const attempted = ref(false);
const submitting = ref(false);

const errors = computed(() => registerFieldErrors(form));

/** 错误贴着字段显示：失焦过的字段即时反馈，未碰过的字段只在提交后统一提示 */
function errorOf(field: keyof typeof form): string {
  return attempted.value || touched[field] ? errors.value[field] : '';
}

async function onSubmit() {
  if (submitting.value) {
    return;
  }
  attempted.value = true;
  if (hasRegisterError(errors.value)) {
    return;
  }
  submitting.value = true;
  const payload = toRegisterPayload(form);
  const registered = await auth
    .register(payload.loginName, payload.password, payload.nickname)
    .then(() => true, () => false);
  submitting.value = false;
  if (!registered) {
    // 登录名已存在等 Core 业务文案已由请求层逐字提示
    return;
  }
  // register 返回的就是登录用的 TokenDto，注册成功后当前会话已经建立
  showToast('注册成功，已自动登录');
  const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : '/home';
  await router.replace(redirect);
}

function toLogin() {
  void router.replace({ name: 'login', query: route.query });
}
</script>

<template>
  <div class="reg-page">
    <van-nav-bar title="注册" left-arrow fixed placeholder @click-left="goBack" />

    <main class="reg-body">
      <h2 class="reg-caption">创建账号</h2>
      <p class="reg-hint">
        登录名 {{ LOGIN_NAME_MIN_LENGTH }}-{{ LOGIN_NAME_MAX_LENGTH }} 个字符，密码
        {{ PASSWORD_MIN_LENGTH }}-{{ PASSWORD_MAX_LENGTH }} 个字符，昵称选填不超过
        {{ NICKNAME_MAX_LENGTH }} 个字符。
      </p>

      <van-form class="reg-form" @submit="onSubmit">
        <van-field
          v-model="form.loginName"
          label="登录名"
          placeholder="用于登录"
          autocomplete="username"
          clearable
          :maxlength="LOGIN_NAME_MAX_LENGTH"
          :error-message="errorOf('loginName')"
          @blur="touched.loginName = true"
        />
        <van-field
          v-model="form.password"
          type="password"
          label="密码"
          placeholder="请输入密码"
          autocomplete="new-password"
          :maxlength="PASSWORD_MAX_LENGTH"
          :error-message="errorOf('password')"
          @blur="touched.password = true"
        />
        <van-field
          v-model="form.confirmPassword"
          type="password"
          label="确认密码"
          placeholder="再次输入密码"
          autocomplete="new-password"
          :maxlength="PASSWORD_MAX_LENGTH"
          :error-message="errorOf('confirmPassword')"
          @blur="touched.confirmPassword = true"
        />
        <van-field
          v-model="form.nickname"
          label="昵称"
          placeholder="选填，留空默认用登录名"
          :maxlength="NICKNAME_MAX_LENGTH"
          :error-message="errorOf('nickname')"
          @blur="touched.nickname = true"
        />

        <div class="reg-actions">
          <van-button
            block
            round
            type="primary"
            native-type="submit"
            :loading="submitting"
            loading-text="注册中..."
          >
            注册并登录
          </van-button>
        </div>
      </van-form>

      <p class="reg-note">注册成功后会自动登录，之后请使用登录名登录。</p>
      <button type="button" class="reg-switch" @click="toLogin">已有账号？返回登录</button>
    </main>
  </div>
</template>

<style scoped>
.reg-page {
  min-height: 100%;
  padding-bottom: calc(var(--h5-gap-xl) + env(safe-area-inset-bottom));
  background: var(--h5-bg);
}

.reg-body {
  margin: var(--h5-gap-md) var(--h5-gap-lg) 0;
}

.reg-caption {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  line-height: 28px;
}

.reg-hint {
  margin: var(--h5-gap-xs) 0 var(--h5-gap-lg);
  color: var(--h5-text-secondary);
  font-size: 12px;
  line-height: 18px;
}

.reg-form {
  overflow: hidden;
  background: var(--h5-card);
  border: 1px solid var(--h5-border);
  border-radius: var(--h5-radius-card);
}

.reg-form :deep(.van-field__control) {
  font-size: 15px;
}

.reg-actions {
  padding: var(--h5-gap-lg) var(--h5-gap-md) var(--h5-gap-md);
}

.reg-note {
  margin: var(--h5-gap-md) 0 0;
  color: var(--h5-text-tertiary);
  font-size: 12px;
  line-height: 18px;
}

.reg-switch {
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

.reg-switch:active {
  background: var(--h5-fill);
}
</style>
