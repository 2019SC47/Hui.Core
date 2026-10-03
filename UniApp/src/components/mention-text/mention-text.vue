<template>
  <text class="mention-text"
    ><template v-for="(seg, index) in segments" :key="index"
      ><text v-if="seg.userId && links" class="mention-text__at" @tap.stop="openUser(seg.userId)">{{ seg.text }}</text
      ><text v-else>{{ seg.text }}</text></template
    ></text
  >
</template>

<script setup lang="ts">
import { computed } from 'vue';
import type { MentionDto } from '@/api/types';
import { splitMentionSegments } from '@/utils/mention';
import { navigateTo } from '@/utils/navigate';

const props = withDefaults(defineProps<{ content: string; mentions?: MentionDto[]; links?: boolean }>(), {
  mentions: () => [],
  links: true,
});

/**
 * 提及段的位置与长度都以服务端回读的 `mentions` 为准，客户端不拿昵称再匹配一次：
 * 作者改过正文时位置会失效，`splitMentionSegments` 对不上就退回纯文本，不做假链接。
 */
const segments = computed(() => splitMentionSegments(props.content, props.mentions));

function openUser(userId: string): void {
  navigateTo(`/pages/space/user?userId=${userId}`);
}
</script>

<style lang="scss" scoped>
.mention-text {
  &__at {
    color: $hui-color-primary-text;
  }
}
</style>
