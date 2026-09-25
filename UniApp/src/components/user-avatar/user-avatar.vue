<template>
  <image v-if="avatar" class="user-avatar" :src="avatar" :style="boxStyle" mode="aspectFill" />
  <view v-else class="user-avatar user-avatar--fallback" :style="boxStyle">
    <text class="user-avatar__letter" :style="letterStyle">{{ letter }}</text>
  </view>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useUsersStore } from '@/stores/users';

const props = withDefaults(defineProps<{ userId?: string; size?: number }>(), {
  userId: '',
  size: 56,
});

const users = useUsersStore();

const avatar = computed(() => users.avatarOf(props.userId));
const letter = computed(() => users.nameOf(props.userId).slice(0, 1));
const boxStyle = computed(() => ({ width: `${props.size}rpx`, height: `${props.size}rpx` }));
const letterStyle = computed(() => ({ fontSize: `${Math.round(props.size / 2.4)}rpx` }));
</script>

<style lang="scss" scoped>
.user-avatar {
  flex-shrink: 0;
  border-radius: 50%;
  background: $hui-bg-color-page;

  &--fallback {
    display: flex;
    align-items: center;
    justify-content: center;
  }

  &__letter {
    color: $hui-text-color-placeholder;
    line-height: 1;
  }
}
</style>
