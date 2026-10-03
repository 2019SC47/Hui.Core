<script setup lang="ts">
import { computed } from 'vue';

import type { MentionDto } from '@/types/mention';
import { splitMentionSegments } from '@/utils/mention';

/**
 * 正文里的 `@显示名` 渲成可点片段，点进用户主页；位置或服务端回读缺失时只出纯文本。
 * `links=false` 给卡片这类整块可点的容器用：嵌套链接会破坏外层路由链接，只上色不给跳转。
 */
const props = withDefaults(
  defineProps<{
    content: string;
    mentions?: MentionDto[];
    links?: boolean;
  }>(),
  { mentions: () => [], links: true },
);

const segments = computed(() => splitMentionSegments(props.content, props.mentions));
</script>

<template>
  <span class="mention-text">
    <template v-for="(segment, index) in segments" :key="index">
      <RouterLink
        v-if="segment.userId && links"
        class="mention-link"
        :to="{ name: 'user-home', params: { userId: segment.userId } }"
      >{{ segment.text }}</RouterLink>
      <span v-else-if="segment.userId" class="mention-link">{{ segment.text }}</span>
      <span v-else>{{ segment.text }}</span>
    </template>
  </span>
</template>

<style scoped>
.mention-text {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.mention-link {
  color: var(--h5-primary);
  text-decoration: none;
}
</style>
