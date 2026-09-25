<script setup lang="ts">
import { computed } from 'vue';

import { useAuthorStore } from '@/stores/authors';
import { formatTime } from '@/utils/format';

const props = withDefaults(defineProps<{ userId: string; createdAt?: string; link?: boolean }>(), {
  createdAt: '',
  link: true,
});

const authors = useAuthorStore();

const author = computed(() => authors.pick(props.userId));
const name = computed(() => author.value?.nickname || author.value?.account || '社区用户');
const initial = computed(() => name.value.slice(0, 1));
</script>

<template>
  <component
    :is="link ? 'router-link' : 'div'"
    class="author-line"
    :class="{ 'author-line--plain': !link }"
    :to="link ? { name: 'user-home', params: { userId } } : undefined"
  >
    <van-image
      v-if="author?.avatar"
      round
      width="28"
      height="28"
      :src="author.avatar"
      fit="cover"
    />
    <span v-else class="author-avatar-fallback">{{ initial }}</span>
    <span class="author-name">{{ name }}</span>
    <span v-if="createdAt" class="author-time">{{ formatTime(createdAt) }}</span>
  </component>
</template>

<style scoped>
.author-line {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  color: inherit;
  font-size: 13px;
  text-decoration: none;
}

.author-line--plain {
  cursor: default;
}

.author-avatar-fallback {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: #dfe5ee;
  color: var(--h5-text-secondary);
  font-size: 13px;
}

.author-name {
  overflow: hidden;
  color: var(--h5-text);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.author-time {
  flex: none;
  color: var(--h5-text-secondary);
  font-size: 12px;
}
</style>
