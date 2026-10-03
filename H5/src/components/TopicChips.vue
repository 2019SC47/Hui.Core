<script setup lang="ts">
import { ref, watch } from 'vue';

import { loadTopicBriefs } from '@/api/modules/topic';
import type { TopicBrief } from '@/types/topic';
import { normalizeTopicIds } from '@/utils/topic';

/**
 * 内容详情的话题标签行。Core 的四类内容 DTO 只回 TopicIds（没有名称、也没有批量取话题的端点），
 * 名称在这里统一解析：按 id 并发取一次并缓存到会话结束，失败或被停用的话题直接不渲染。
 */
const props = withDefaults(defineProps<{ topicIds: string[]; link?: boolean }>(), { link: true });

const briefs = ref<TopicBrief[]>([]);

watch(
  () => props.topicIds,
  async (ids) => {
    const normalized = normalizeTopicIds(ids ?? []);
    if (!normalized.length) {
      briefs.value = [];
      return;
    }
    const resolved = await loadTopicBriefs(normalized).catch(() => []);
    briefs.value = resolved;
  },
  { immediate: true },
);
</script>

<template>
  <div v-if="briefs.length" class="topic-chips">
    <component
      :is="link ? 'router-link' : 'span'"
      v-for="brief in briefs"
      :key="brief.id"
      class="chip topic-chip"
      :to="link ? { name: 'topic-view', params: { id: brief.id } } : undefined"
    >
      <span class="topic-chip__sign">#</span>
      {{ brief.name }}
    </component>
  </div>
</template>

<style scoped>
.topic-chips {
  display: flex;
  flex-wrap: wrap;
  gap: var(--h5-gap-sm);
}

.topic-chip {
  max-width: 100%;
  overflow: hidden;
  color: var(--h5-text-secondary);
  text-decoration: none;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.topic-chip:active {
  background: var(--h5-fill);
}

.topic-chip__sign {
  margin-right: 2px;
  color: var(--h5-primary);
}
</style>