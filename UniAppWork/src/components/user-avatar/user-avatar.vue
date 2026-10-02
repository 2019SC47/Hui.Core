<template>
  <image v-if="avatar" class="user-avatar" :src="avatar" :style="boxStyle" mode="aspectFill" />
  <view v-else class="user-avatar user-avatar--fallback" :style="fallbackStyle">
    <text class="user-avatar__letter" :style="letterStyle">{{ letter }}</text>
  </view>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useUsersStore } from '@/stores/users';

const props = withDefaults(defineProps<{ userId?: string; size?: number; src?: string; name?: string }>(), {
  userId: '',
  size: 56,
  /** 服务端内联作者资料（已拼绝对地址的头像、显示名）时直传，不再依赖 users 缓存。 */
  src: '',
  name: '',
});

const users = useUsersStore();

/** 低饱和底色 + 同色系深字，让同屏多个无头像用户不至于糊成一片灰。 */
const TINTS = [
  { bg: '#eef3fb', fg: '#3f5b80' },
  { bg: '#eef5f0', fg: '#3f6b52' },
  { bg: '#f7f1e8', fg: '#7a5c33' },
  { bg: '#f2f0f7', fg: '#5a4d72' },
];

const avatar = computed(() => props.src || users.avatarOf(props.userId));
const letter = computed(() => (props.name || users.nameOf(props.userId)).slice(0, 1));

const tintColor = computed(() => {
  const id = props.userId || '';
  let hash = 0;
  for (let index = 0; index < id.length; index += 1) {
    hash = (hash * 31 + id.charCodeAt(index)) % 997;
  }
  return TINTS[hash % TINTS.length];
});

const boxStyle = computed(() => ({ width: `${props.size}rpx`, height: `${props.size}rpx` }));
const fallbackStyle = computed(() => ({ ...boxStyle.value, backgroundColor: tintColor.value.bg }));
const letterStyle = computed(() => ({
  fontSize: `${Math.round(props.size / 2.4)}rpx`,
  color: tintColor.value.fg,
}));
</script>

<style lang="scss" scoped>
.user-avatar {
  flex-shrink: 0;
  border-radius: 50%;
  background: $hui-bg-color-subtle;

  &--fallback {
    display: flex;
    align-items: center;
    justify-content: center;
  }

  &__letter {
    font-weight: $hui-font-weight-medium;
    line-height: 1;
  }
}
</style>
