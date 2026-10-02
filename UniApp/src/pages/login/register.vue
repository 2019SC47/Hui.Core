<template>
  <view class="page">
    <view class="brand">
      <text class="brand__name">注册新账号</text>
      <text class="brand__slogan">登录名 3-64 位，密码 6-128 位，昵称选填</text>
    </view>

    <view class="form">
      <view class="field" :class="{ 'field--active': focused === 'loginName' }">
        <text class="field__label">登录名</text>
        <input
          v-model="form.loginName"
          class="field__input"
          placeholder="用于登录的账号名"
          :maxlength="64"
          :adjust-position="true"
          @focus="focused = 'loginName'"
          @blur="focused = ''"
          @input="clearError('loginName')"
        />
      </view>
      <text v-if="errors.loginName" class="field-error">{{ errors.loginName }}</text>

      <view class="field" :class="{ 'field--active': focused === 'password' }">
        <text class="field__label">密码</text>
        <input
          v-model="form.password"
          class="field__input"
          password
          placeholder="至少 6 位"
          :maxlength="128"
          :adjust-position="true"
          @focus="focused = 'password'"
          @blur="focused = ''"
          @input="clearError('password')"
        />
      </view>
      <text v-if="errors.password" class="field-error">{{ errors.password }}</text>

      <view class="field" :class="{ 'field--active': focused === 'confirmPassword' }">
        <text class="field__label">确认密码</text>
        <input
          v-model="form.confirmPassword"
          class="field__input"
          password
          placeholder="再输入一次密码"
          :maxlength="128"
          :adjust-position="true"
          @focus="focused = 'confirmPassword'"
          @blur="focused = ''"
          @input="clearError('confirmPassword')"
        />
      </view>
      <text v-if="errors.confirmPassword" class="field-error">{{ errors.confirmPassword }}</text>

      <view class="field" :class="{ 'field--active': focused === 'nickname' }">
        <text class="field__label">昵称</text>
        <input
          v-model="form.nickname"
          class="field__input"
          placeholder="选填，不填默认用登录名"
          :maxlength="100"
          :adjust-position="true"
          @focus="focused = 'nickname'"
          @blur="focused = ''"
          @input="clearError('nickname')"
        />
      </view>
      <text v-if="errors.nickname" class="field-error">{{ errors.nickname }}</text>

      <!-- 服务端业务原文：不改写、不归类，逐字展示 -->
      <text v-if="serverError" class="form-error">{{ serverError }}</text>

      <button
        class="submit"
        hover-class="hui-press-dark"
        :loading="submitting"
        :disabled="submitting"
        @tap="submit"
      >
        {{ submitting ? '注册中' : '注 册' }}
      </button>

      <text class="tip">注册成功即已登录，之后用登录名和密码登录</text>

      <view class="switch">
        <text class="switch__text">已有账号？</text>
        <text class="switch__link" hover-class="hui-press" @tap="toLogin">去登录</text>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { useAuthStore } from '@/stores/auth';
import { navigateBack, relaunchHome } from '@/utils/navigate';
import { showToast } from '@/utils/ui';
import {
  buildRegisterPayload,
  validateRegisterForm,
  type RegisterErrors,
  type RegisterField,
  type RegisterForm,
} from '@/utils/register';

const authStore = useAuthStore();

const form = reactive<RegisterForm>({
  loginName: '',
  password: '',
  confirmPassword: '',
  nickname: '',
});

const errors = ref<RegisterErrors>({});
const serverError = ref('');
const submitting = ref(false);
const redirectUrl = ref('');
/** 只做视觉焦点态：小程序里 input 伪类拿不到，用 focus/blur 记当前字段。 */
const focused = ref('');

onLoad((options) => {
  const target = options?.redirect;
  redirectUrl.value = target ? decodeURIComponent(String(target)) : '';
});

function clearError(field: RegisterField): void {
  if (errors.value[field]) {
    const next = { ...errors.value };
    delete next[field];
    errors.value = next;
  }

  serverError.value = '';
}

function afterRegister(): void {
  if (redirectUrl.value) {
    uni.reLaunch({ url: redirectUrl.value });
    return;
  }

  relaunchHome();
}

async function submit(): Promise<void> {
  if (submitting.value) {
    return;
  }

  const payload = buildRegisterPayload(form);
  if (!payload) {
    errors.value = validateRegisterForm(form);
    serverError.value = '';
    return;
  }

  errors.value = {};
  serverError.value = '';
  submitting.value = true;

  try {
    await authStore.register(payload);
    showToast('注册成功', 'success');
    afterRegister();
  } catch (error) {
    // 登录名已存在、长度不符等文案由服务端给出，界面逐字展示并常驻到下次输入。
    // 不再叠 Toast：同一个字符串会闪现两次，Toast 消失后用户反而看不到原因。
    serverError.value = error instanceof Error && error.message ? error.message : '注册失败，请稍后重试';
  } finally {
    submitting.value = false;
  }
}

function toLogin(): void {
  navigateBack();
}
</script>

<style lang="scss" scoped>
.page {
  padding: 0 $hui-gap-page-x calc(#{$hui-spacing-xl} + env(safe-area-inset-bottom));
}

.brand {
  display: flex;
  flex-direction: column;
  padding: $hui-spacing-xl 0 $hui-spacing-lg;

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
  border-bottom: $hui-hairline;

  &--active {
    border-bottom-color: $hui-color-primary;

    .field__label {
      color: $hui-color-primary-text;
    }
  }

  &__label {
    width: 180rpx;
    font-size: $hui-font-size-base;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color;
  }

  &__input {
    flex: 1;
    min-width: 0;
    height: $hui-tap-height;
    font-size: $hui-font-size-base;
    color: $hui-text-color;
  }
}

/* 校验错误贴字段，不靠 Toast 单独承担 */
.field-error {
  display: block;
  padding: 0 0 $hui-spacing-xs;
  font-size: $hui-font-size-xs;
  line-height: $hui-line-height-tight;
  color: $hui-color-danger;
}

.form-error {
  display: block;
  margin-top: $hui-spacing-sm;
  font-size: $hui-font-size-xs;
  line-height: $hui-line-height-base;
  color: $hui-color-danger;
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

.tip {
  display: block;
  margin-top: $hui-spacing-sm;
  font-size: $hui-font-size-xs;
  line-height: $hui-line-height-base;
  color: $hui-text-color-secondary;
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
