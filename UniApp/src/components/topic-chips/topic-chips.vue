<template>
  <view v-if="topics.length" class="topic-chips">
    <text
      v-for="topic in topics"
      :key="topic.id"
      class="topic-chips__item hui-chip is-accent is-pill"
      hover-class="hui-press"
      @tap="open(topic.id)"
    >
      #{{ topic.name }}
    </text>
  </view>
</template>

<script setup lang="ts">
import { navigateTo } from '@/utils/navigate';
import type { TopicBrief } from '@/api/topic';

/** 内容详情里回显已绑定话题，点进去看该话题下的聚合内容。 */
defineProps<{ topics: TopicBrief[] }>();

function open(id: string): void {
  navigateTo(`/pages/hashtag/detail?id=${id}`);
}
</script>

<style lang="scss" scoped>
.topic-chips {
  display: flex;
  flex-wrap: wrap;
  margin-top: $hui-spacing-sm;

  &__item {
    margin: 0 $hui-spacing-xs $hui-spacing-xs 0;
  }
}
</style>
