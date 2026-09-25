<template>
  <view class="topic-card" @tap="emit('open', topic.id)">
    <view class="topic-card__head">
      <view class="topic-card__flags">
        <text v-if="topic.isTop" class="topic-card__flag topic-card__flag--top">置顶</text>
        <text v-if="topic.status === FORUM_TOPIC_STATUS.closed" class="topic-card__flag">已关闭</text>
      </view>
      <text class="topic-card__title">{{ topic.title }}</text>
    </view>

    <view class="topic-card__meta">
      <view class="topic-card__who">
        <user-avatar class="topic-card__avatar" :user-id="topic.authorId" :size="40" />
        <text class="topic-card__author">{{ users.nameOf(topic.authorId) }}</text>
        <text v-if="boardName" class="topic-card__board">{{ boardName }}</text>
      </view>
      <view class="topic-card__stats">
        <text>{{ timeAgo(topic.lastReplyAt ?? topic.createdAt) }}</text>
        <text>{{ topic.replyCount }} 回复</text>
        <text>{{ topic.viewCount }} 浏览</text>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { FORUM_TOPIC_STATUS, type ForumBoard, type ForumTopic } from '@/api/forum';
import { useUsersStore } from '@/stores/users';
import { timeAgo } from '@/utils/format';

const props = defineProps<{ topic: ForumTopic; boards: ForumBoard[] }>();

const users = useUsersStore();

const emit = defineEmits<{
  open: [id: string];
}>();

const boardName = computed(() => props.boards.find((board) => board.id === props.topic.boardId)?.name ?? '');
</script>

<style lang="scss" scoped>
.topic-card {
  padding: $hui-spacing-base;
  background: $hui-bg-color;
  border-radius: $hui-radius-base;

  &__head {
    display: flex;
    align-items: flex-start;
  }

  &__flags {
    display: flex;
    flex-shrink: 0;
    margin-right: 12rpx;
  }

  &__flag {
    margin-right: 8rpx;
    padding: 2rpx 10rpx;
    font-size: 20rpx;
    line-height: 1.5;
    color: $hui-text-color-secondary;
    border: 2rpx solid $hui-border-color;
    border-radius: $hui-radius-sm;

    &--top {
      color: $hui-color-danger;
      border-color: rgba(239, 68, 68, 0.4);
    }
  }

  &__title {
    flex: 1;
    min-width: 0;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
    font-size: $hui-font-size-lg;
    font-weight: 600;
    line-height: 1.4;
    color: $hui-text-color;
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
    max-width: 200rpx;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    font-size: 22rpx;
    color: $hui-text-color-secondary;
  }

  &__board {
    margin-left: 12rpx;
    padding: 2rpx 12rpx;
    font-size: 20rpx;
    color: $hui-color-primary;
    background: $hui-color-primary-light;
    border-radius: $hui-radius-sm;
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
}
</style>
