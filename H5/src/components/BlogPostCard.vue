<script setup lang="ts">
import { computed } from 'vue';

import type { BlogPostDto } from '@/types/blog';
import { formatTime } from '@/utils/format';
import AuthorLine from './AuthorLine.vue';

const props = defineProps<{ post: BlogPostDto }>();

const timeText = computed(() => formatTime(props.post.publishedAt ?? props.post.createdAt));
/** 「我的」列表含草稿与隐藏文章，Core 用 status 0/1/2 区分，列表行必须标出来 */
const statusLabel = computed(() => {
  if (props.post.status === 0) {
    return '草稿';
  }
  return props.post.status === 2 ? '已隐藏' : '';
});
</script>

<template>
  <router-link
    class="blog-item"
    :class="{ 'blog-item--plain': !post.cover }"
    :to="{ name: 'blog-detail', params: { id: post.id } }"
  >
    <div class="blog-main">
      <h2 class="blog-title">{{ post.title }}</h2>
      <p v-if="post.summary" class="blog-summary">{{ post.summary }}</p>
      <div class="blog-foot">
        <AuthorLine :user-id="post.authorId" :name="post.authorName" :avatar="post.authorAvatar" :link="false" />
        <span v-if="statusLabel" class="chip blog-status">{{ statusLabel }}</span>
        <span class="blog-time">{{ timeText }}</span>
      </div>
      <div v-if="post.tags.length" class="blog-item-tags">
        <span v-for="tag in post.tags.slice(0, 3)" :key="tag.id" class="chip">{{ tag.name }}</span>
      </div>
    </div>
    <van-image v-if="post.cover" class="blog-cover" :src="post.cover" fit="cover" />
    <div class="blog-metrics">
      <span class="metric">
        <van-icon name="eye-o" />
        <span class="num">{{ post.viewCount }}</span>
      </span>
      <span class="metric">
        <van-icon name="comment-o" />
        <span class="num">{{ post.commentCount }}</span>
      </span>
      <span class="metric">
        <van-icon name="like-o" />
        <span class="num">{{ post.likeCount }}</span>
      </span>
      <span class="metric">
        <van-icon name="star-o" />
        <span class="num">{{ post.favoriteCount }}</span>
      </span>
    </div>
  </router-link>
</template>

<style scoped>
/* 正文列 + 右侧封面的两栏行；封面缺位时正文自动铺满 */
.blog-item {
  display: grid;
  grid-template-columns: 1fr 96px;
  gap: var(--h5-gap-md);
  padding: var(--h5-gap-md) var(--h5-gap-lg);
  border-bottom: 1px solid var(--h5-hairline);
  color: inherit;
  text-decoration: none;
}

.blog-item:active {
  background: var(--h5-fill);
}

.blog-item--plain {
  grid-template-columns: 1fr;
}

.blog-main {
  display: flex;
  flex-direction: column;
  gap: var(--h5-gap-sm);
  min-width: 0;
}

.blog-title {
  margin: 0;
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  color: var(--h5-text);
  font-size: 16px;
  font-weight: 600;
  line-height: 24px;
}

.blog-summary {
  margin: 0;
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  color: var(--h5-text-secondary);
  font-size: 13px;
  line-height: 20px;
}

.blog-cover {
  grid-row: span 2;
  overflow: hidden;
  aspect-ratio: 4 / 3;
  border-radius: var(--h5-radius-chip);
}

.blog-foot {
  display: flex;
  align-items: center;
  min-width: 0;
}

.blog-foot :deep(.author-line) {
  flex: 1;
}

.blog-status {
  flex: none;
  margin-right: var(--h5-gap-sm);
}

.blog-time {
  flex: none;
  margin-left: var(--h5-gap-sm);
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.blog-item-tags {
  display: flex;
  gap: var(--h5-gap-xs);
  overflow: hidden;
}

.blog-item-tags .chip {
  flex: none;
}

.blog-metrics {
  grid-column: 1 / -1;
  display: flex;
  align-items: center;
  gap: var(--h5-gap-lg);
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.blog-metrics .metric {
  color: inherit;
}
</style>
