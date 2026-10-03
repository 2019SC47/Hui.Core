<script setup lang="ts">
import { computed } from 'vue';

import type { SpacePostDto } from '@/types/space';
import AuthorLine from './AuthorLine.vue';
import MentionText from './MentionText.vue';

const props = defineProps<{ post: SpacePostDto }>();

const visibilityLabel = computed(() => {
  if (props.post.visibility === 1) {
    return '仅自己';
  }
  return props.post.visibility === 2 ? '好友可见' : '';
});
</script>

<template>
  <router-link class="post-card card" :to="{ name: 'feed-detail', params: { id: post.id } }">
    <div class="post-head">
      <AuthorLine
        :user-id="post.userId"
        :name="post.authorName"
        :avatar="post.authorAvatar"
        :created-at="post.createdAt"
        :link="false"
      />
      <span v-if="visibilityLabel" class="chip post-visibility">{{ visibilityLabel }}</span>
    </div>
    <p class="post-content"><MentionText :content="post.content" :mentions="post.mentions" :links="false" /></p>
    <div v-if="post.images?.length" class="post-images">
      <van-image
        v-for="image in post.images.slice(0, 3)"
        :key="image"
        :src="image"
        fit="cover"
      />
    </div>
    <div class="post-foot">
      <span class="metric">
        <van-icon name="comment-o" />
        <span class="num">{{ post.commentCount }}</span>
      </span>
      <span class="metric">
        <van-icon name="like-o" />
        <span class="num">{{ post.likeCount }}</span>
      </span>
    </div>
  </router-link>
</template>

<style scoped>
.post-card {
  display: block;
  padding: var(--h5-gap-md);
  color: inherit;
  text-decoration: none;
}

.post-card:active {
  background: var(--h5-fill);
}

.post-head {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-sm);
  min-width: 0;
}

.post-head :deep(.author-line) {
  flex: 1;
}

.post-visibility {
  flex: none;
}

.post-content {
  margin: var(--h5-gap-sm) 0 0;
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
  font-size: 15px;
  line-height: 24px;
  word-break: break-word;
}

.post-images {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: var(--h5-gap-xs);
  margin-top: var(--h5-gap-sm);
}

.post-images :deep(.van-image) {
  overflow: hidden;
  aspect-ratio: 1;
  border-radius: var(--h5-radius-chip);
}

.post-foot {
  display: flex;
  align-items: center;
  margin-top: var(--h5-gap-sm);
}
</style>
