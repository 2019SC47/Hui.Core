<script setup lang="ts">
import { computed } from 'vue';

import type { FollowUserDto } from '@/types/social';

const props = defineProps<{
  item: FollowUserDto;
  relation: string;
  /** 匿名访问时关系字段是 null，本人出现在列表里也不给按钮 */
  showAction: boolean;
  busy: boolean;
}>();

const emit = defineEmits<{ open: [userId: string]; toggle: [userId: string] }>();

function displayName(item: FollowUserDto) {
  return item.nickname || item.name || item.account || '社区用户';
}

/** 老项目 follow_txt 的四级文案；关系字段为 null 表示匿名访问，不显示按钮 */
const followText = computed(() => {
  if (props.item.isFollowing && props.item.isFollowedBy) {
    return '互相关注';
  }
  if (props.item.isFollowing) {
    return '已关注';
  }
  if (props.item.isFollowedBy) {
    return '被关注';
  }
  return '关注';
});
</script>

<template>
  <div class="follow-row">
    <button type="button" class="follow-row__main" @click="emit('open', item.userId)">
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
    <button
      v-if="showAction"
      type="button"
      class="follow-btn"
      :class="{ 'follow-btn--on': item.isFollowing }"
      :disabled="busy"
      @click="emit('toggle', item.userId)"
    >
      {{ followText }}
    </button>
  </div>
</template>

<style scoped>
.follow-row {
  display: flex;
  align-items: center;
  min-height: 68px;
  padding-right: var(--h5-gap-md);
}

.follow-row + .follow-row {
  border-top: 1px solid var(--h5-hairline);
}

.follow-row__main {
  display: flex;
  flex: 1;
  align-items: center;
  gap: var(--h5-gap-md);
  min-width: 0;
  padding: 10px var(--h5-gap-md);
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
}

.follow-row__main:active {
  background: var(--h5-fill);
}

.follow-row__main :deep(.van-image) {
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

/* 列表里的关系按钮统一走中性样式：一页只留一处强调色，未关注用描边、已关注用灰底 */
.follow-btn {
  flex: none;
  min-width: 72px;
  height: 28px;
  margin-left: var(--h5-gap-sm);
  border: 1px solid var(--h5-border);
  border-radius: var(--h5-radius-pill);
  background: var(--h5-card);
  color: var(--h5-text-secondary);
  font-size: 12px;
}

.follow-btn--on {
  border-color: transparent;
  background: var(--h5-fill);
  color: var(--h5-text-tertiary);
}

.follow-btn:active {
  opacity: 0.7;
}
</style>
