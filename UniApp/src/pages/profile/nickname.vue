<template>
  <view class="nickname">
    <state-block
      :state="state"
      :error-text="errorText"
      empty-text="暂时无法修改昵称"
      empty-hint="请稍后重试或重新登录"
      @retry="loadProfile"
    >
      <view class="card">
        <text class="card__label">昵称</text>
        <view class="field" :class="{ 'field--active': focused === 'nickname' }">
          <input
            v-model="value"
            class="field__input"
            type="text"
            :maxlength="PROFILE_LIMITS.nickname"
            placeholder="社区里展示的名字"
            placeholder-class="field__placeholder"
            @focus="focused = 'nickname'"
            @blur="focused = ''"
          />
          <text class="field__counter">{{ value.length }}/{{ PROFILE_LIMITS.nickname }}</text>
        </view>
        <text class="card__tip">留空保存会清除昵称，清除后社区里显示账号名。</text>
      </view>

      <view class="nickname__bar">
        <view
          class="nickname__primary"
          :class="{ 'nickname__primary--busy': submitting }"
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
    value.value = data.nickname ?? '';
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
    const nickname = value.value.trim();
    await patchProfile({ nickname: nickname || undefined });

    if (profile.value) {
      users.merge({
        id: profile.value.userId,
        account: profile.value.account,
        nickname: nickname || undefined,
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
.nickname {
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

  &__tip {
    display: block;
    margin-top: $hui-spacing-sm;
    font-size: $hui-font-size-xs;
    line-height: $hui-line-height-base;
    color: $hui-text-color-secondary;
  }
}

.field {
  display: flex;
  flex-direction: row;
  align-items: center;
  min-height: $hui-tap-height;
  padding: $hui-spacing-sm 0 0;
  border-bottom: 2rpx solid $hui-border-color;

  &--active {
    border-bottom-color: $hui-color-primary;
  }

  &__input {
    flex: 1;
    min-width: 0;
    height: $hui-tap-height;
    font-size: $hui-font-size-base;
    color: $hui-text-color;
  }

  &__counter {
    flex-shrink: 0;
    margin-left: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    text-align: right;
    color: $hui-text-color-placeholder;
  }

  &__placeholder {
    color: $hui-text-color-placeholder;
  }
}

.nickname__bar {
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

.nickname__primary {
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
