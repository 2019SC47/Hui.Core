<template>
  <view class="post-card" @tap="emit('open', post.id)">
    <view class="post-card__main">
      <text class="post-card__title">{{ post.title }}</text>
      <text v-if="post.summary" class="post-card__summary">{{ post.summary }}</text>
      <view v-if="post.tags.length" class="post-card__tags">
        <text v-for="tag in post.tags" :key="tag.id" class="post-card__tag">{{ tag.name }}</text>
      </view>
      <view class="post-card__meta">
        <view class="post-card__who">
          <user-avatar class="post-card__avatar" :user-id="post.authorId" :size="40" />
          <text class="post-card__author">{{ users.nameOf(post.authorId) }}</text>
        </view>
        <view class="post-card__stats">
          <text>{{ timeAgo(post.publishedAt ?? post.createdAt ?? '') }}</text>
          <text>{{ post.viewCount }} 阅读</text>
          <text>{{ post.commentCount }} 评论</text>
          <text>{{ post.likeCount }} 点赞</text>
        </view>
      </view>
    </view>
    <image v-if="post.cover" class="post-card__cover" :src="toFileUrl(post.cover)" mode="aspectFill" />
  </view>
</template>

<script setup lang="ts">
import { timeAgo, toFileUrl } from '@/utils/format';
import { useUsersStore } from '@/stores/users';
import type { BlogPost } from '@/api/blog';

defineProps<{ post: BlogPost }>();

const users = useUsersStore();

const emit = defineEmits<{
  open: [id: string];
}>();
</script>

<style lang="scss" scoped>
.post-card {
  display: flex;
  padding: $hui-spacing-base;
  background: $hui-bg-color;
  border-radius: $hui-radius-base;

  &__main {
    flex: 1;
    min-width: 0;
  }

  &__title {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
    font-size: $hui-font-size-lg;
    font-weight: 600;
    line-height: 1.4;
    color: $hui-text-color;
  }

  &__summary {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
    margin-top: 8rpx;
    font-size: $hui-font-size-sm;
    line-height: 1.5;
    color: $hui-text-color-secondary;
  }

  &__tags {
    display: flex;
    flex-wrap: wrap;
    margin-top: 12rpx;
  }

  &__tag {
    margin: 0 12rpx 8rpx 0;
    padding: 2rpx 12rpx;
    font-size: 22rpx;
    color: $hui-color-primary;
    background: $hui-color-primary-light;
    border-radius: $hui-radius-sm;
  }

  &__meta {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-top: 12rpx;
  }

  &__who {
    display: flex;
    align-items: center;
    min-width: 0;
    margin-right: $hui-spacing-sm;
  }

  &__avatar {
    margin-right: 10rpx;
  }

  &__author {
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    font-size: 22rpx;
    color: $hui-text-color-secondary;
  }

  &__stats {
    display: flex;
    align-items: center;
    flex-shrink: 0;

    text {
      margin-left: 24rpx;
      font-size: 22rpx;
      color: $hui-text-color-placeholder;
    }
  }

  &__cover {
    width: 180rpx;
    height: 132rpx;
    margin-left: $hui-spacing-base;
    border-radius: $hui-radius-sm;
    background: $hui-bg-color-page;
    flex-shrink: 0;
  }
}
</style>
