<script setup lang="ts">
import type { FollowUserDto } from '@/types/social';

defineProps<{ item: FollowUserDto; relation: string }>();

const emit = defineEmits<{ open: [userId: string] }>();

function displayName(item: FollowUserDto) {
  return item.nickname || item.name || item.account || '社区用户';
}
</script>

<template>
  <button type="button" class="follow-row" @click="emit('open', item.userId)">
    <van-image
      v-if="item.avatar"
      round
      width="48"
      height="48"
      :src="item.avatar"
      fit="cover"
    />
    <span v-else class="follow-avatar">{{ displayName(item).slice(0, 1) }}</span>
    <span class="follow-main">
      <strong>{{ displayName(item) }}</strong>
      <small>@{{ item.account }}</small>
    </span>
    <span class="follow-side">
      <small v-if="relation">{{ relation }}</small>
      <van-icon name="arrow" class="follow-arrow" />
    </span>
  </button>
</template>

<style scoped>
.follow-row {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-md);
  width: 100%;
  min-height: 68px;
  padding: 10px var(--h5-gap-md);
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
}

.follow-row:active {
  background: var(--h5-fill);
}

.follow-row + .follow-row {
  border-top: 1px solid var(--h5-hairline);
}

.follow-row :deep(.van-image) {
  flex: none;
}

.follow-avatar {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  border-radius: 50%;
  background: var(--h5-primary-soft);
  color: var(--h5-primary);
  font-weight: 600;
}

.follow-main {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.follow-main strong {
  overflow: hidden;
  color: var(--h5-text);
  font-size: 15px;
  font-weight: 600;
  line-height: 22px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.follow-main small {
  overflow: hidden;
  color: var(--h5-text-tertiary);
  font-size: 12px;
  line-height: 18px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.follow-side {
  display: flex;
  flex: none;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
}

.follow-side small {
  color: var(--h5-text-tertiary);
  font-size: 11px;
  line-height: 16px;
}

.follow-arrow {
  color: var(--van-gray-7);
  font-size: 14px;
}
</style>
