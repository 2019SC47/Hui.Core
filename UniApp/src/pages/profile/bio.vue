<template>
  <view class="bio">
    <state-block
      :state="state"
      :error-text="errorText"
      empty-text="暂时无法修改简介"
      empty-hint="请稍后重试或重新登录"
      @retry="loadProfile"
    >
      <view class="card">
        <text class="card__label">个性签名</text>
        <view class="field" :class="{ 'field--active': focused === 'bio' }">
          <textarea
            v-model="value"
            class="field__textarea"
            :maxlength="PROFILE_LIMITS.bio"
            placeholder="一句话介绍自己"
            placeholder-class="field__placeholder"
            @focus="focused = 'bio'"
            @blur="focused = ''"
          />
          <text class="field__counter">{{ value.length }}/{{ PROFILE_LIMITS.bio }}</text>
        </view>
      </view>

      <view class="bio__bar">
        <view
          class="bio__primary"
          :class="{ 'bio__primary--busy': submitting }"
          hover-class="hui-press-dark"
          @tap="save"
        >
          {{ submitting ? '保存中…' : '保存' }}
        </view>
      </view>
    </state-block>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { getProfile, patchProfile, PROFILE_LIMITS, type UserProfile } from '@/api/user';
import { useUsersStore } from '@/stores/users';
import { requireLogin } from '@/utils/auth-guard';
import { navigateBack } from '@/utils/navigate';
import { toastError, showToast } from '@/utils/ui';

const users = useUsersStore();

const state = ref<'ready' | 'loading' | 'empty' | 'error'>('loading');
const errorText = ref('加载失败');
const submitting = ref(false);
const profile = ref<UserProfile | null>(null);
const value = ref('');
/** 只做视觉焦点态：小程序里 input 伪类拿不到，用 focus/blur 记当前字段。 */
const focused = ref('');

async function loadProfile(): Promise<void> {
  state.value = 'loading';

  try {
    const data = await getProfile();
    profile.value = data;
    value.value = data.bio ?? '';
    state.value = 'ready';
  } catch (error) {
    errorText.value = error instanceof Error && error.message ? error.message : '加载失败';
    state.value = 'error';
  }
}

async function save(): Promise<void> {
  if (submitting.value) {
    return;
  }

  submitting.value = true;

  try {
    await patchProfile({ bio: value.value.trim() || undefined });
    if (profile.value) {
      users.merge({
        id: profile.value.userId,
        account: profile.value.account,
        nickname: profile.value.nickname,
        avatar: profile.value.avatar,
      });
    }

    showToast('已保存', 'success');
    navigateBack();
  } catch (error) {
    toastError(error, '保存失败');
  } finally {
    submitting.value = false;
  }
}

onLoad(() => {
  if (!requireLogin()) {
    state.value = 'empty';
    return;
  }

  void loadProfile();
});
</script>

<style lang="scss" scoped>
.bio {
  min-height: 100vh;
  padding: $hui-spacing-sm $hui-gap-page-x calc(#{$hui-tap-height} + #{$hui-spacing-base} * 2);
  background: $hui-bg-color-page;
}

.card {
  padding: $hui-spacing-base;
  background: $hui-bg-color;
  border: $hui-hairline;
  border-radius: $hui-radius-lg;

  &__label {
    display: block;
    font-size: $hui-font-size-sm;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color-secondary;
  }
}

.field {
  padding-top: $hui-spacing-sm;
  border-bottom: 2rpx solid $hui-border-color;

  &--active {
    border-bottom-color: $hui-color-primary;
  }

  &__textarea {
    width: 100%;
    min-height: 240rpx;
    font-size: $hui-font-size-base;
    line-height: $hui-line-height-base;
    color: $hui-text-color;
    box-sizing: border-box;
  }

  &__counter {
    display: block;
    padding: $hui-spacing-xs 0 $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    text-align: right;
    color: $hui-text-color-placeholder;
  }

  &__placeholder {
    color: $hui-text-color-placeholder;
  }
}

.bio__bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 20;
  padding: $hui-spacing-base $hui-gap-page-x;
  padding-bottom: calc(#{$hui-spacing-sm} + env(safe-area-inset-bottom));
  background: $hui-bg-color;
  box-shadow: $hui-shadow-bar;
}

.bio__primary {
  display: flex;
  align-items: center;
  justify-content: center;
  height: $hui-tap-height;
  font-size: $hui-font-size-base;
  font-weight: $hui-font-weight-medium;
  color: $hui-text-color-inverse;
  background: $hui-color-primary;
  border-radius: $hui-radius-pill;

  &--busy {
    background: $hui-color-primary-dark;
  }
}
</style>
