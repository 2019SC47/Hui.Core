<script setup lang="ts">
import { computed } from 'vue';

import { useAuthorStore } from '@/stores/authors';
import { formatTime } from '@/utils/format';

const props = withDefaults(
  defineProps<{
    userId: string;
    /** Core 的内容列表与详情已内联作者昵称头像，传入即不再打批量接口 */
    name?: string | null;
    avatar?: string | null;
    createdAt?: string;
    link?: boolean;
  }>(),
  { name: '', avatar: '', createdAt: '', link: true },
);

const authors = useAuthorStore();

// 评论、回复、聊天这类只有 userId 的场景才回退到批量缓存
const cached = computed(() => (props.name ? null : authors.pick(props.userId)));
const name = computed(
  () => props.name || cached.value?.nickname || cached.value?.account || '社区用户',
);
const avatar = computed(() => props.avatar || cached.value?.avatar || '');
const initial = computed(() => name.value.slice(0, 1));
</script>

<template>
  <component
    :is="link ? 'router-link' : 'div'"
    class="author-line"
    :class="{ 'author-line--plain': !link }"
    :to="link ? { name: 'user-home', params: { userId } } : undefined"
  >
    <van-image v-if="avatar" round width="28" height="28" :src="avatar" fit="cover" />
    <span v-else class="avatar-fb author-avatar-fallback">{{ initial }}</span>
    <span class="author-name">{{ name }}</span>
    <span v-if="createdAt" class="author-time">{{ formatTime(createdAt) }}</span>
  </component>
</template>

<style scoped>
.author-line {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-sm);
  min-width: 0;
  color: inherit;
  font-size: 13px;
  text-decoration: none;
}

.author-line--plain {
  cursor: default;
}

.author-line :deep(.van-image) {
  flex: none;
}

.author-avatar-fallback {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: var(--h5-avatar-sm);
  height: var(--h5-avatar-sm);
  font-size: 13px;
}

.author-name {
  overflow: hidden;
  color: var(--h5-text-secondary);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.author-time {
  flex: none;
  margin-left: auto;
  color: var(--h5-text-tertiary);
  font-size: 12px;
}
</style>
