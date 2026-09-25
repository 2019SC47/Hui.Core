<script setup lang="ts">
import { computed } from 'vue';

const props = withDefaults(
  defineProps<{
    userId: string;
    size?: number;
  }>(),
  {
    size: 22,
  },
);

/**
 * Core 用户端用户信息接口落地前（agents交流/20260925-141200），
 * 昵称降级为 Guid 前 8 位；接口就绪后只改本组件。
 */
const displayName = computed(() => props.userId.slice(0, 8));

const avatarColor = computed(() => {
  let hash = 0;
  for (const ch of props.userId) {
    hash = (hash * 31 + ch.charCodeAt(0)) % 360;
  }
  return `hsl(${hash}, 55%, 60%)`;
});

const avatarStyle = computed(() => ({
  width: `${props.size}px`,
  height: `${props.size}px`,
  background: avatarColor.value,
  fontSize: `${Math.round(props.size * 0.5)}px`,
}));
</script>

<template>
  <span class="user-badge" :title="userId">
    <span class="badge-avatar" :style="avatarStyle">
      {{ displayName.slice(0, 1).toUpperCase() }}
    </span>
    <span class="badge-name">{{ displayName }}</span>
  </span>
</template>

<style scoped>
.user-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.badge-avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  border-radius: 50%;
  color: #fff;
  font-weight: 600;
  user-select: none;
}

.badge-name {
  font-size: 12px;
  color: #9499a0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
</style>
