<template>
  <view class="video-card" hover-class="hui-press" @tap="open">
    <view class="video-card__thumb">
      <image
        v-if="video.cover"
        class="video-card__cover"
        :src="toFileUrl(video.cover)"
        mode="aspectFill"
      />
      <view v-else class="video-card__cover video-card__cover--empty">
        <view class="hui-icon is-lg video-card__mark hui-icon--video" />
      </view>
      <text v-if="durationText" class="video-card__duration">{{ durationText }}</text>
      <text v-if="statusLabel" class="hui-chip is-accent video-card__status">{{ statusLabel }}</text>
    </view>

    <view class="video-card__main">
      <text class="video-card__title hui-clamp-2">{{ video.title }}</text>
      <view class="video-card__who">
        <user-avatar class="video-card__avatar" :user-id="video.authorId" :size="44" />
        <text class="video-card__author hui-ellipsis">{{ users.nameOf(video.authorId) }}</text>
        <text v-if="timeText" class="video-card__time">{{ timeText }}</text>
      </view>
      <view class="video-card__stats">
        <view class="video-card__stat">
          <view class="hui-icon is-xs hui-icon--play" />
          <text>{{ formatCount(video.playCount) }}</text>
        </view>
        <!-- 弹幕没有对应图形，「数字 + 弹幕」文字更符合社区站读法，与 H5 卡片一致 -->
        <text class="video-card__stat">{{ formatCount(video.danmakuCount) }} 弹幕</text>
        <view class="video-card__stat">
          <view class="hui-icon is-xs hui-icon--like" />
          <text>{{ formatCount(video.likeCount) }}</text>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { VIDEO_STATUS_TEXT, type Video } from '@/api/video';
import { useUsersStore } from '@/stores/users';
import { formatCount, formatDuration, timeAgo, toFileUrl } from '@/utils/format';
import { navigateTo } from '@/utils/navigate';

const props = withDefaults(defineProps<{ video: Video; collectedAt?: string }>(), {
  collectedAt: '',
});

const users = useUsersStore();

/** 时长为 0 的多是未填时长的旧数据，显示 00:00 反而干扰观感，直接不出角标。 */
const durationText = computed(() =>
  props.video.durationSeconds > 0 ? formatDuration(props.video.durationSeconds) : ''
);

/** Core 的 status 只有作者本人能看到非 1，「我的视频」列表必须区分草稿与下架。 */
const statusLabel = computed(() =>
  props.video.status === 1 ? '' : VIDEO_STATUS_TEXT[props.video.status] ?? ''
);

/** 收藏列表传收藏时间，其余显示相对发布时间。 */
const timeText = computed(() => {
  if (props.collectedAt) {
    return `收藏于 ${timeAgo(props.collectedAt)}`;
  }

  return props.video.publishedAt ? timeAgo(props.video.publishedAt) : '';
});

function open(): void {
  navigateTo(`/pages/video/detail?id=${props.video.id}`);
}
</script>

<style lang="scss" scoped>
/* 16:9 大封面在上、信息在下的社区视频卡；padding-bottom 撑比例，兼容不支持 aspect-ratio 的旧容器 */
.video-card {
  overflow: hidden;
  background: $hui-bg-color;
  border: $hui-hairline;
  border-radius: $hui-radius-lg;

  &__thumb {
    position: relative;
    height: 0;
    padding-bottom: 56.25%;
    background: $hui-bg-color-subtle;
  }

  &__cover {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;

    &--empty {
      display: flex;
      align-items: center;
      justify-content: center;
    }
  }

  &__mark {
    width: 56rpx;
    height: 56rpx;
    opacity: 0.55;
  }

  /* 时长压在封面右下，社区站的固定读法 */
  &__duration {
    position: absolute;
    right: $hui-spacing-sm;
    bottom: $hui-spacing-sm;
    padding: 0 $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    line-height: 36rpx;
    color: $hui-text-color-inverse;
    background: rgba(24, 25, 28, 0.65);
    border-radius: $hui-radius-sm;
  }

  &__status {
    position: absolute;
    left: $hui-spacing-sm;
    bottom: $hui-spacing-sm;
  }

  &__main {
    padding: $hui-spacing-base;
  }

  &__title {
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-semibold;
    line-height: $hui-line-height-tight;
    color: $hui-text-color;
  }

  &__who {
    display: flex;
    align-items: center;
    min-width: 0;
    margin-top: $hui-spacing-sm;
  }

  &__avatar {
    margin-right: $hui-spacing-xs;
  }

  &__author {
    flex: 1;
    min-width: 0;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__time {
    flex-shrink: 0;
    margin-left: $hui-spacing-sm;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-placeholder;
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
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;

    text {
      margin-left: $hui-spacing-xs;
    }
  }
}
</style>
