<template>
  <view class="group">
    <view class="group__card">
      <view class="field" :class="{ 'field--active': focused === 'name' }">
        <text class="field__label">群聊名称</text>
        <input
          v-model="name"
          class="field__input"
          maxlength="40"
          placeholder="给群聊起个名字"
          placeholder-class="field__placeholder"
          @focus="focused = 'name'"
          @blur="focused = ''"
        />
        <text class="field__counter">{{ name.length }}/40</text>
      </view>
    </view>

    <view class="group__section">
      <text class="group__section-title">选择好友</text>
      <text v-if="memberIds.length" class="group__section-count hui-chip is-pill is-accent">已选 {{ memberIds.length }}</text>
    </view>

    <view class="group__card">
      <!-- checkbox 的 color 是组件属性，拿不到 SCSS 令牌，只能重复写一次强调色字面量 -->
      <checkbox-group @change="changeMembers">
        <label v-for="friend in friends" :key="friend.userId" class="member" hover-class="hui-press">
          <checkbox :value="friend.userId" color="#fb7299" />
          <user-avatar :user-id="friend.userId" :size="72" />
          <view class="member__main">
            <text class="member__name">{{ friendName(friend) }}</text>
            <text class="member__sub">@{{ friend.account }}</text>
          </view>
        </label>
      </checkbox-group>
    </view>

    <view class="group__footer">
      <button class="group__submit" :disabled="submitting" hover-class="hui-press-dark" @tap="submit">创建群聊</button>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { createGroup } from '@/api/chat';
import { listFriends, type Friend } from '@/api/social';
import { requireLogin } from '@/utils/auth-guard';
import { navigateTo } from '@/utils/navigate';
import { showToast, toastError } from '@/utils/ui';

const name = ref('');
const friends = ref<Friend[]>([]);
const memberIds = ref<string[]>([]);
const submitting = ref(false);
/** 只做视觉焦点态：小程序里 input 伪类拿不到，用 focus/blur 记当前字段。 */
const focused = ref('');

function friendName(friend: Friend): string {
  return friend.remark || friend.nickname || friend.name || friend.account;
}

function changeMembers(event: { detail: { value: string[] } }): void {
  memberIds.value = event.detail.value;
}

async function submit(): Promise<void> {
  const groupName = name.value.trim();
  if (!groupName) {
    showToast('请输入群聊名称');
    return;
  }
  if (!memberIds.value.length) {
    showToast('至少选择一个好友');
    return;
  }

  submitting.value = true;
  try {
    const sessionId = await createGroup(groupName, memberIds.value);
    navigateTo(`/pages/chat/detail?sessionId=${sessionId}&name=${encodeURIComponent(groupName)}`);
  } catch (error) {
    toastError(error, '创建失败');
  } finally {
    submitting.value = false;
  }
}

onLoad(async () => {
  if (!requireLogin()) return;
  try {
    friends.value = await listFriends();
  } catch (error) {
    toastError(error, '好友加载失败');
  }
});
</script>

<style lang="scss" scoped>
.group {
  min-height: 100vh;
  padding: $hui-spacing-sm $hui-gap-page-x calc(#{$hui-tap-height} + #{$hui-spacing-base} * 2 + env(safe-area-inset-bottom));
  background: $hui-bg-color-page;

  &__card {
    padding: 0 $hui-spacing-base;
    background: $hui-bg-color;
    border: $hui-hairline;
    border-radius: $hui-radius-lg;
  }

  &__section {
    display: flex;
    align-items: center;
    padding: $hui-spacing-base $hui-spacing-xs $hui-spacing-xs;

    &-title {
      font-size: $hui-font-size-sm;
      font-weight: $hui-font-weight-medium;
      color: $hui-text-color-secondary;
    }

    &-count {
      margin-left: $hui-spacing-xs;
    }
  }

  &__footer {
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    z-index: 20;
    padding: $hui-spacing-base $hui-gap-page-x;
    padding-bottom: calc(#{$hui-spacing-base} + env(safe-area-inset-bottom));
    background: $hui-bg-color;
    box-shadow: $hui-shadow-bar;
  }

  &__submit {
    height: $hui-tap-height;
    margin: 0;
    line-height: $hui-tap-height;
    font-size: $hui-font-size-base;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color-inverse;
    background: $hui-color-primary;
    border-radius: $hui-radius-pill;

    &::after {
      border: none;
    }

    &[disabled] {
      color: $hui-text-color-inverse;
      background: $hui-color-primary-dark;
    }
  }
}

.field {
  display: flex;
  align-items: center;
  min-height: calc(#{$hui-tap-height} + #{$hui-spacing-sm});
  padding: $hui-spacing-sm 0;
  border-bottom: 2rpx solid $hui-border-color;

  &--active {
    border-bottom-color: $hui-color-primary;

    .field__label {
      color: $hui-color-primary-text;
    }
  }

  &__label {
    flex-shrink: 0;
    margin-right: $hui-spacing-sm;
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

  &__placeholder {
    color: $hui-text-color-placeholder;
  }

  &__counter {
    flex-shrink: 0;
    margin-left: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }
}

.member {
  display: flex;
  align-items: center;
  min-height: calc(#{$hui-tap-height} + #{$hui-spacing-sm} * 2);
  border-radius: $hui-radius-sm;

  & + & {
    border-top: $hui-hairline;
  }

  checkbox {
    margin-right: $hui-spacing-xs;
    transform: scale(0.8);
  }

  &__main {
    flex: 1;
    min-width: 0;
    margin-left: $hui-spacing-sm;
  }

  &__name {
    display: block;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    font-size: $hui-font-size-base;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color;
  }

  &__sub {
    display: block;
    overflow: hidden;
    margin-top: 4rpx;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }
}
</style>
