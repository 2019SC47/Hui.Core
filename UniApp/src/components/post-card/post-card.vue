<template>
  <view class="post-card" hover-class="hui-press" @tap="emit('open', post.id)">
    <view class="post-card__main">
      <text class="post-card__title">{{ post.title }}</text>
      <text v-if="post.summary" class="post-card__summary">{{ post.summary }}</text>
      <view v-if="post.tags.length" class="post-card__tags">
        <text v-for="tag in post.tags" :key="tag.id" class="post-card__tag hui-chip is-accent">{{ tag.name }}</text>
      </view>
      <view class="post-card__meta">
        <view class="post-card__who">
          <user-avatar class="post-card__avatar" :user-id="post.authorId" :size="44" />
          <text class="post-card__author">{{ users.nameOf(post.authorId) }}</text>
          <text class="post-card__dot">·</text>
          <text class="post-card__time">{{ timeAgo(post.publishedAt ?? post.createdAt ?? '') }}</text>
        </view>
        <view class="post-card__stats">
          <view class="post-card__stat">
            <view class="hui-icon is-xs hui-icon--view" />
            <text>{{ post.viewCount }}</text>
          </view>
          <view class="post-card__stat">
            <view class="hui-icon is-xs hui-icon--comment" />
            <text>{{ post.commentCount }}</text>
          </view>
          <view class="post-card__stat">
            <view class="hui-icon is-xs hui-icon--like" />
            <text>{{ post.likeCount }}</text>
          </view>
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
  border: $hui-hairline;
  border-radius: $hui-radius-lg;

  &__main {
    flex: 1;
    min-width: 0;
  }

  &__title {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-semibold;
    line-height: $hui-line-height-tight;
    color: $hui-text-color;
  }

  &__summary {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-sm;
    line-height: $hui-line-height-base;
    color: $hui-text-color-secondary;
  }

  &__tags {
    display: flex;
    flex-wrap: wrap;
    margin-top: $hui-spacing-sm;
  }

  &__tag {
    margin: 0 $hui-spacing-xs $hui-spacing-xs 0;
  }

  &__meta {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    margin-top: $hui-spacing-sm;
  }

  &__who {
    display: flex;
    align-items: center;
    max-width: 100%;
    min-width: 0;
  }

  &__avatar {
    margin-right: $hui-spacing-xs;
  }

  &__author {
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__dot {
    margin: 0 $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-placeholder;
  }

  &__time {
    flex-shrink: 0;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__stats {
    display: flex;
    align-items: center;
    margin-top: $hui-spacing-xs;
  }

  &__stat {
    display: flex;
    align-items: center;
    margin-right: $hui-spacing-base;

    text {
      margin-left: $hui-spacing-xs;
      font-size: $hui-font-size-xs;
      color: $hui-text-color-secondary;
    }
  }

  &__cover {
    width: 200rpx;
    height: 144rpx;
    margin-left: $hui-spacing-base;
    border-radius: $hui-radius-sm;
    background: $hui-bg-color-page;
    flex-shrink: 0;
  }
}
</style>
