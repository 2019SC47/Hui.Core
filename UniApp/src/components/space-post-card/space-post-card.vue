<template>
  <view class="space-card" @tap="emit('open', post.id)">
    <view class="space-card__head">
      <user-avatar
        class="space-card__avatar"
        :user-id="post.userId"
        :size="72"
        @tap.stop="emit('author', post.userId)"
      />
      <view class="space-card__who">
        <text class="space-card__name" @tap.stop="emit('author', post.userId)">
          {{ users.nameOf(post.userId) }}
        </text>
        <view class="space-card__sub">
          <text>{{ timeAgo(post.createdAt) }}</text>
          <text v-if="post.visibility !== SPACE_VISIBILITY.public" class="space-card__vis">
            {{ SPACE_VISIBILITY_TEXT[post.visibility] }}
          </text>
        </view>
      </view>
    </view>

    <text v-if="post.content" class="space-card__text" :class="{ 'space-card__text--clamp': clamp }">
      {{ post.content }}
    </text>

    <view v-if="post.images.length" class="space-card__images" :class="gridClass">
      <image
        v-for="(src, index) in post.images"
        :key="index"
        class="space-card__img"
        :src="toFileUrl(src)"
        mode="aspectFill"
      />
    </view>

    <view class="space-card__foot">
      <text class="space-card__stat">{{ post.likeCount }} 赞</text>
      <text class="space-card__stat">{{ post.commentCount }} 评论</text>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { SPACE_VISIBILITY, SPACE_VISIBILITY_TEXT, type SpacePost } from '@/api/space';
import { useUsersStore } from '@/stores/users';
import { timeAgo, toFileUrl } from '@/utils/format';

const props = withDefaults(defineProps<{ post: SpacePost; clamp?: boolean }>(), { clamp: true });

const users = useUsersStore();

const emit = defineEmits<{
  open: [id: string];
  author: [userId: string];
}>();

/** 单图放大成两列，其余按三列方格排布，避免一张小图占满整行。 */
const gridClass = computed(() => (props.post.images.length === 1 ? 'space-card__images--single' : ''));
</script>

<style lang="scss" scoped>
.space-card {
  padding: $hui-spacing-base;
  background: $hui-bg-color;
  border-radius: $hui-radius-base;

  &__head {
    display: flex;
    align-items: center;
  }

  &__avatar {
    margin-right: $hui-spacing-sm;
  }

  &__who {
    flex: 1;
    min-width: 0;
  }

  &__name {
    display: block;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    font-size: $hui-font-size-base;
    font-weight: 600;
    color: $hui-text-color;
  }

  &__sub {
    display: flex;
    align-items: center;
    margin-top: 4rpx;

    text {
      font-size: 22rpx;
      color: $hui-text-color-placeholder;
    }
  }

  &__vis {
    margin-left: 12rpx;
    padding: 2rpx 10rpx;
    font-size: 20rpx;
    color: $hui-color-warning;
    border: 2rpx solid rgba(245, 158, 11, 0.35);
    border-radius: $hui-radius-sm;
  }

  &__text {
    display: block;
    margin-top: $hui-spacing-sm;
    font-size: $hui-font-size-base;
    line-height: 1.6;
    color: $hui-text-color;
    white-space: pre-wrap;
    word-break: break-all;

    &--clamp {
      display: -webkit-box;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 5;
      overflow: hidden;
      white-space: normal;
    }
  }

  &__images {
    display: flex;
    flex-wrap: wrap;
    margin-top: $hui-spacing-sm;
  }

  &__img {
    width: 196rpx;
    height: 196rpx;
    margin: 8rpx 8rpx 0 0;
    background: $hui-bg-color-page;
    border-radius: $hui-radius-sm;
  }

  &__images--single &__img {
    width: 400rpx;
    height: 400rpx;
  }

  &__foot {
    display: flex;
    align-items: center;
    margin-top: $hui-spacing-sm;
    padding-top: 12rpx;
    border-top: 2rpx solid $hui-border-color;
  }

  &__stat {
    margin-right: $hui-spacing-base;
    font-size: 22rpx;
    color: $hui-text-color-secondary;
  }
}
</style>
