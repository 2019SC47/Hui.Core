<script setup lang="ts">
import { computed } from 'vue';

import type { SpacePostDto } from '@/types/space';
import AuthorLine from './AuthorLine.vue';

const props = defineProps<{ post: SpacePostDto }>();

const visibilityLabel = computed(() => {
  if (props.post.visibility === 1) {
    return '仅自己';
  }
  return props.post.visibility === 2 ? '好友可见' : '';
});
</script>

<template>
  <router-link class="post-card" :to="{ name: 'feed-detail', params: { id: post.id } }">
    <div class="post-head">
      <AuthorLine :user-id="post.userId" :created-at="post.createdAt" :link="false" />
      <span v-if="visibilityLabel" class="post-visibility">{{ visibilityLabel }}</span>
    </div>
    <p class="post-content">{{ post.content }}</p>
    <div v-if="post.images?.length" class="post-images">
      <van-image
        v-for="image in post.images.slice(0, 3)"
        :key="image"
        width="88"
        height="88"
        :src="image"
        fit="cover"
        radius="4"
      />
    </div>
    <div class="post-foot">
      <span class="post-metric">
        <van-icon name="comment-o" />
        {{ post.commentCount }}
      </span>
      <span class="post-metric">
        <van-icon name="like-o" />
        {{ post.likeCount }}
      </span>
    </div>
  </router-link>
</template>

<style scoped>
.post-card {
  display: block;
  padding: 12px 0;
  border-bottom: 1px solid var(--h5-border);
  color: inherit;
  text-decoration: none;
}

.post-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.post-visibility {
  flex: none;
  padding: 2px 6px;
  border: 1px solid var(--h5-border);
  border-radius: 4px;
  color: var(--h5-text-secondary);
  font-size: 11px;
}

.post-content {
  margin: 8px 0 0;
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
  font-size: 15px;
  line-height: 1.6;
  word-break: break-word;
}

.post-images {
  display: flex;
  gap: 4px;
  margin-top: 8px;
}

.post-foot {
  display: flex;
  align-items: center;
  gap: 20px;
  margin-top: 8px;
  color: var(--h5-text-secondary);
  font-size: 12px;
}

.post-metric {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
</style>
