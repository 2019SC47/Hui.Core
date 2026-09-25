<template>
  <view class="room">
    <view class="room__card">
      <view class="field" :class="{ 'field--active': focused === 'name' }">
        <text class="field__label">聊天室名称</text>
        <input
          v-model="name"
          class="field__input"
          maxlength="40"
          placeholder="给聊天室起个名字"
          placeholder-class="field__placeholder"
          @focus="focused = 'name'"
          @blur="focused = ''"
        />
        <text class="field__counter">{{ name.length }}/40</text>
      </view>

      <view class="field field--area" :class="{ 'field--active': focused === 'description' }">
        <text class="field__label">简介</text>
        <textarea
          v-model="description"
          class="field__textarea"
          maxlength="200"
          auto-height
          placeholder="说说是关于什么的（可留空）"
          placeholder-class="field__placeholder"
          @focus="focused = 'description'"
          @blur="focused = ''"
        />
        <text class="field__counter">{{ description.length }}/200</text>
      </view>
    </view>

    <view class="room__card room__card--switch">
      <view class="switch-row" hover-class="hui-press" @tap="togglePublic">
        <view class="switch-row__main">
          <text class="switch-row__label">公开聊天室</text>
          <text class="switch-row__hint">公开后会出现在聊天室广场，任何人都能自己进来</text>
        </view>
        <view class="toggle" :class="{ 'toggle--on': isPublic }">
          <view class="toggle__knob" />
        </view>
      </view>
    </view>

    <view class="room__footer">
      <button class="room__submit" :disabled="submitting" hover-class="hui-press-dark" @tap="submit">
        {{ submitting ? '创建中…' : '创建聊天室' }}
      </button>
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { createRoom } from '@/api/chat';
import { requireLogin } from '@/utils/auth-guard';
import { showToast, toastError } from '@/utils/ui';

const name = ref('');
const description = ref('');
const isPublic = ref(true);
const submitting = ref(false);
/** 只做视觉焦点态：小程序里 input 伪类拿不到，用 focus/blur 记当前字段。 */
const focused = ref('');

function togglePublic(): void {
  isPublic.value = !isPublic.value;
}

async function submit(): Promise<void> {
  const roomName = name.value.trim();
  if (!roomName) {
    showToast('请输入聊天室名称');
    return;
  }
  if (submitting.value) {
    return;
  }

  submitting.value = true;
  try {
    const sessionId = await createRoom({
      name: roomName,
      description: description.value.trim() || undefined,
      isPublic: isPublic.value,
    });
    // 创建完直接顶掉表单页，返回手势不会再落回空表单
    uni.redirectTo({ url: `/pages/chat/detail?sessionId=${sessionId}&name=${encodeURIComponent(roomName)}` });
  } catch (error) {
    toastError(error, '创建失败');
  } finally {
    submitting.value = false;
  }
}

onLoad(() => {
  requireLogin();
});
</script>

<style lang="scss" scoped>
.room {
  min-height: 100vh;
  padding: $hui-spacing-sm $hui-gap-page-x calc(#{$hui-tap-height} + #{$hui-spacing-base} * 2 + env(safe-area-inset-bottom));
  background: $hui-bg-color-page;

  &__card {
    padding: 0 $hui-spacing-base;
    background: $hui-bg-color;
    border: $hui-hairline;
    border-radius: $hui-radius-lg;

    &--switch {
      margin-top: $hui-spacing-sm;
      padding: 0;
    }
  }

  &__footer {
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

  &:last-child {
    border-bottom: none;
  }

  &--area {
    align-items: flex-start;
  }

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
    height: $hui-control-height;
    font-size: $hui-font-size-base;
    color: $hui-text-color;
  }

  &__textarea {
    flex: 1;
    min-width: 0;
    min-height: $hui-control-height;
    font-size: $hui-font-size-base;
    line-height: $hui-line-height-base;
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

.switch-row {
  display: flex;
  align-items: center;
  min-height: calc(#{$hui-tap-height} + #{$hui-spacing-sm});
  padding: $hui-spacing-sm $hui-spacing-base;
  border-radius: $hui-radius-lg;

  &__main {
    flex: 1;
    min-width: 0;
    padding-right: $hui-spacing-base;
  }

  &__label {
    display: block;
    font-size: $hui-font-size-base;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color;
  }

  &__hint {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    line-height: $hui-line-height-base;
    color: $hui-text-color-secondary;
  }
}

/*
 * 开关用 view 自绘而不是原生 switch：二态语义要在两端保持一致的令牌配色，
 * 原生组件的着色只能传字面色值。
 */
.toggle {
  display: flex;
  align-items: center;
  flex-shrink: 0;
  width: 88rpx;
  height: 48rpx;
  padding: 4rpx;
  background: $hui-border-color-strong;
  border-radius: $hui-radius-pill;
  box-sizing: border-box;
  transition: background-color 0.2s ease;

  &--on {
    background: $hui-color-primary;
  }

  &__knob {
    width: 40rpx;
    height: 40rpx;
    background: $hui-text-color-inverse;
    border-radius: 50%;
    transition: transform 0.2s ease;
  }

  &--on &__knob {
    transform: translateX(40rpx);
  }
}
</style>
