<script setup lang="ts">
import { computed } from 'vue';
import type { MentionDto } from '@/types/mention';

const props = withDefaults(
  defineProps<{
    content: string;
    mentions?: MentionDto[];
  }>(),
  { mentions: () => [] },
);

const emit = defineEmits<{ clickMention: [userId: string] }>();

type Segment = { text: string; userId?: string };

const segments = computed<Segment[]>(() => {
  const result: Segment[] = [];
  let offset = 0;
  const mentions = [...props.mentions].sort((a, b) => a.startIndex - b.startIndex);
  for (const mention of mentions) {
    if (mention.startIndex < offset || mention.startIndex < 0 || mention.length <= 0) continue;
    const end = mention.startIndex + mention.length;
    if (end > props.content.length) continue;
    if (mention.startIndex > offset) result.push({ text: props.content.slice(offset, mention.startIndex) });
    result.push({ text: props.content.slice(mention.startIndex, end), userId: mention.userId });
    offset = end;
  }
  if (offset < props.content.length) result.push({ text: props.content.slice(offset) });
  return result.length > 0 ? result : [{ text: props.content }];
});
</script>

<template>
  <span class="mention-text">
    <template v-for="(segment, index) in segments" :key="index">
      <button
        v-if="segment.userId"
        type="button"
        class="mention-link"
        @click.stop="emit('clickMention', segment.userId)"
      >{{ segment.text }}</button>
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
  display: inline;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--el-color-primary);
  font: inherit;
  cursor: pointer;
}

.mention-link:hover {
  text-decoration: underline;
}
</style>
