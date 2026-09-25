<template>
  <view class="topic-card" hover-class="hui-press" @tap="emit('open', topic.id)">
    <view class="topic-card__head">
      <view class="topic-card__flags">
        <text v-if="topic.isTop" class="topic-card__flag hui-chip is-top">置顶</text>
        <text v-if="topic.status === FORUM_TOPIC_STATUS.closed" class="topic-card__flag hui-chip is-outline">已关闭</text>
      </view>
      <text class="topic-card__title">{{ topic.title }}</text>
    </view>

    <view class="topic-card__meta">
      <view class="topic-card__who">
        <user-avatar class="topic-card__avatar" :user-id="topic.authorId" :size="44" />
        <text class="topic-card__author">{{ users.nameOf(topic.authorId) }}</text>
        <text v-if="boardName" class="topic-card__board hui-chip is-accent">{{ boardName }}</text>
        <text class="topic-card__dot">·</text>
        <text class="topic-card__time">{{ timeAgo(topic.lastReplyAt ?? topic.createdAt) }}</text>
      </view>
      <view class="topic-card__stats">
        <view class="topic-card__stat">
          <view class="hui-icon is-xs hui-icon--comment" />
          <text>{{ topic.replyCount }}</text>
        </view>
        <view class="topic-card__stat">
          <view class="hui-icon is-xs hui-icon--view" />
          <text>{{ topic.viewCount }}</text>
        </view>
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
  border: $hui-hairline;
  border-radius: $hui-radius-lg;

  &__head {
    display: flex;
    align-items: flex-start;
  }

  &__flags {
    display: flex;
    flex-shrink: 0;
    margin-right: $hui-spacing-sm;
  }

  &__flag {
    margin-right: $hui-spacing-xs;
  }

  &__title {
    flex: 1;
    min-width: 0;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-semibold;
    line-height: $hui-line-height-tight;
    color: $hui-text-color;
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
    max-width: 200rpx;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__board {
    margin-left: $hui-spacing-xs;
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
}
</style>
