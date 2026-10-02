<template>
  <view class="page">
    <view class="card">
      <view class="card__mark">
        <view class="hui-icon is-lg hui-icon--lock is-inverse" />
      </view>
      <text class="card__title">扫码登录</text>
      <text class="card__desc">{{ desc }}</text>

      <view v-if="phase === 'ready'" class="account">
        <user-avatar :src="profile?.avatar || ''" :name="displayName" :size="96" />
        <view class="account__info">
          <text class="account__name">{{ displayName }}</text>
          <text class="account__meta">网页端将以此账号登录</text>
        </view>
      </view>

      <button
        v-if="phase === 'ready'"
        class="submit"
        hover-class="hui-press-dark"
        :loading="submitting"
        :disabled="submitting"
        @tap="onConfirm"
      >
        {{ submitting ? '确认中' : '确认登录' }}
      </button>
      <button class="cancel" hover-class="hui-press" @tap="onCancel">
        {{ phase === 'ready' ? '取消' : '返回' }}
      </button>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { cancelQrLogin, confirmQrLogin, scanQrLogin } from '@/api/auth';
import { getProfile, type UserProfile } from '@/api/user';
import { useAuthStore } from '@/stores/auth';
import { gotoLogin, navigateBack } from '@/utils/navigate';
import { QR_LOGIN_CONFIRM_PAGE } from '@/utils/qr-login';
import { showToast, toastError } from '@/utils/ui';

type ConfirmPhase = 'scanning' | 'ready' | 'failed';

const authStore = useAuthStore();

const token = ref('');
const phase = ref<ConfirmPhase>('scanning');
const reason = ref('');
const submitting = ref(false);
const profile = ref<UserProfile | null>(null);

const displayName = computed(() => profile.value?.nickname || authStore.account || '当前账号');

const desc = computed(() => {
  if (phase.value === 'ready') {
    return '网页端正在请求登录，确认后该浏览器将直接进入已登录状态。';
  }

  return phase.value === 'failed' ? reason.value : '正在读取二维码状态…';
});

onLoad((options) => {
  const value = options?.token ? decodeURIComponent(String(options.token)) : '';
  void init(value);
});

async function init(value: string): Promise<void> {
  if (!value) {
    fail('二维码内容不正确，请重新扫码。');
    return;
  }

  // 扫码时通常已登录，但确认前会话可能过期；带 token 回登录页，登录成功后会 reLaunch 回本页继续。
  if (!authStore.isLogin) {
    gotoLogin(`${QR_LOGIN_CONFIRM_PAGE}?token=${encodeURIComponent(value)}`);
    return;
  }

  token.value = value;
  void loadProfile();

  try {
    // 先落 scanned，让网页端从「等待扫码」推进到「待手机确认」，此时用户还没授权。
    await scanQrLogin(token.value);
    phase.value = 'ready';
  } catch (error) {
    const message = error instanceof Error && error.message ? error.message : '二维码已失效，请重新扫码。';
    fail(message);
    toastError(error, message);
  }
}

function fail(message: string): void {
  phase.value = 'failed';
  reason.value = message;
}

/** 头像与昵称只用于让用户看清自己在授权哪个账号，拿不到时由 store 里的账号兜底。 */
async function loadProfile(): Promise<void> {
  try {
    profile.value = await getProfile();
  } catch {
    profile.value = null;
  }
}

async function onConfirm(): Promise<void> {
  submitting.value = true;

  try {
    await confirmQrLogin(token.value);
    showToast('已确认登录', 'success');
    navigateBack();
  } catch (error) {
    toastError(error, '确认失败，请重新扫码');
  } finally {
    submitting.value = false;
  }
}

/** 取消尽力而为：请求失败也要能返回，二维码到时间自然失效。 */
async function onCancel(): Promise<void> {
  if (phase.value === 'ready') {
    await cancelQrLogin(token.value).catch(() => undefined);
  }

  navigateBack();
}
</script>

<style lang="scss" scoped>
.page {
  padding: $hui-spacing-xxl $hui-gap-page-x $hui-spacing-xl;
}

.card {
  padding: $hui-spacing-xl $hui-spacing-md $hui-spacing-lg;
  text-align: center;
  background-color: $hui-bg-color;
  border-radius: $hui-radius-lg;
  box-shadow: $hui-shadow-card;

  &__mark {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 112rpx;
    height: 112rpx;
    margin: 0 auto $hui-spacing-base;
    background-color: $hui-color-primary;
    border-radius: $hui-radius-lg;
  }

  &__title {
    display: block;
    font-size: $hui-font-size-xl;
    font-weight: $hui-font-weight-semibold;
    color: $hui-text-color;
  }

  &__desc {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-sm;
    line-height: $hui-line-height-base;
    color: $hui-text-color-secondary;
  }
}

.account {
  display: flex;
  align-items: center;
  margin: $hui-spacing-lg 0;
  padding: $hui-spacing-sm $hui-spacing-md;
  text-align: left;
  background-color: $hui-bg-color-subtle;
  border-radius: $hui-radius-base;

  &__info {
    flex: 1;
    min-width: 0;
    margin-left: $hui-spacing-sm;
  }

  &__name {
    display: block;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color;
  }

  &__meta {
    display: block;
    margin-top: 4rpx;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }
}

.submit {
  height: $hui-tap-height;
  line-height: $hui-tap-height;
  font-size: $hui-font-size-md;
  font-weight: $hui-font-weight-medium;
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

.cancel {
  margin-top: $hui-spacing-sm;
  height: $hui-tap-height;
  line-height: $hui-tap-height;
  font-size: $hui-font-size-base;
  color: $hui-text-color-secondary;
  background-color: transparent;
  border-radius: $hui-radius-pill;

  &::after {
    border: none;
  }
}
</style>
