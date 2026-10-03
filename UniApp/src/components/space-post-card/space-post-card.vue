<template>
  <view class="space-card" hover-class="hui-press" @tap="emit('open', post.id)">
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
          <text class="space-card__time">{{ timeAgo(post.createdAt) }}</text>
          <text v-if="post.visibility !== SPACE_VISIBILITY.public" class="space-card__vis hui-chip is-warn">
            {{ SPACE_VISIBILITY_TEXT[post.visibility] }}
          </text>
        </view>
      </view>
    </view>

    <mention-text
      v-if="post.content"
      class="space-card__text"
      :class="{ 'space-card__text--clamp': clamp }"
      :content="post.content"
      :mentions="post.mentions"
      :links="false"
    />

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
      <view class="space-card__stat">
        <view class="hui-icon is-xs hui-icon--like" />
        <text>{{ post.likeCount }}</text>
      </view>
      <view class="space-card__stat">
        <view class="hui-icon is-xs hui-icon--comment" />
        <text>{{ post.commentCount }}</text>
      </view>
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
  border: $hui-hairline;
  border-radius: $hui-radius-lg;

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
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color;
  }

  &__sub {
    display: flex;
    align-items: center;
    margin-top: $hui-spacing-xs;

    text {
      font-size: $hui-font-size-xs;
      color: $hui-text-color-secondary;
    }
  }

  &__time {
    flex-shrink: 0;
  }

  &__vis {
    margin-left: $hui-spacing-xs;
  }

  &__text {
    display: block;
    margin-top: $hui-spacing-sm;
    font-size: $hui-font-size-base;
    line-height: $hui-line-height-base;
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
    margin: $hui-spacing-xs $hui-spacing-xs 0 0;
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
    padding-top: $hui-spacing-sm;
    border-top: $hui-hairline;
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
