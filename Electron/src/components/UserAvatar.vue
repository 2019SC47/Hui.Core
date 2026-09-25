<script setup lang="ts">
import { computed } from 'vue';

import { avatarText } from '@/utils/format';

const props = withDefaults(
  defineProps<{
    name?: string | null;
    avatar?: string | null;
    size?: number;
    /** 未设置头像时用主色底衬托首字 */
    brand?: boolean;
  }>(),
  { size: 36, brand: false },
);

const text = computed(() => avatarText(props.name));
const style = computed(() => ({
  '--avatar-size': `${props.size}px`,
  '--avatar-font': `${Math.max(12, Math.round(props.size * 0.42))}px`,
}));
</script>

<template>
  <el-avatar :size="size" :src="avatar || undefined" class="user-avatar" :style="style" :class="{ brand }">
    {{ text }}
  </el-avatar>
</template>

<style scoped>
.user-avatar {
  flex: none;
  background: var(--bg-panel-subtle);
  color: var(--text-regular);
  font-size: var(--avatar-font);
}

.user-avatar.brand {
  background: var(--el-color-primary);
  color: #fff;
}
</style>
