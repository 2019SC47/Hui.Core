<template>
  <view class="podcast-card" hover-class="hui-press" @tap="open">
    <image
      v-if="podcast.cover"
      class="podcast-card__cover"
      :src="toFileUrl(podcast.cover)"
      mode="aspectFill"
    />
    <view v-else class="podcast-card__cover podcast-card__cover--empty">
      <view class="hui-icon is-lg podcast-card__mark hui-icon--audio" />
    </view>

    <view class="podcast-card__main">
      <view class="podcast-card__title-row">
        <text class="podcast-card__title hui-ellipsis">{{ podcast.title }}</text>
        <text v-if="podcast.subscribed" class="hui-chip is-accent podcast-card__state">已订阅</text>
      </view>
      <text v-if="podcast.description" class="podcast-card__desc hui-clamp-2">{{ podcast.description }}</text>
      <view class="podcast-card__foot">
        <text class="podcast-card__author hui-ellipsis">{{ podcast.author }}</text>
        <text class="podcast-card__stat">{{ podcast.episodeCount }} 期</text>
        <text class="podcast-card__stat">{{ formatCount(podcast.subscribeCount) }} 订阅</text>
        <text v-if="timeText" class="podcast-card__time">{{ timeText }}</text>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import type { Podcast } from '@/api/podcast';
import { formatCount, formatTime, toFileUrl } from '@/utils/format';
import { navigateTo } from '@/utils/navigate';

const props = defineProps<{ podcast: Podcast }>();

/** updatedAt 是 Core 的 UpdatedAt ?? PublishedAt ?? CreatedAt 兜底值，为空直接不显示。 */
const timeText = computed(() =>
  props.podcast.updatedAt ? `更新于 ${formatTime(props.podcast.updatedAt)}` : ''
);

function open(): void {
  navigateTo(`/pages/podcast/detail?id=${props.podcast.id}`);
}
</script>

<style lang="scss" scoped>
/* 方封面在左、文字在右：专辑列表要能在手机上一次看到更多条目 */
.podcast-card {
  display: flex;
  padding: $hui-spacing-md;
  border-bottom: $hui-hairline;

  &__cover {
    flex-shrink: 0;
    width: 176rpx;
    height: 176rpx;
    overflow: hidden;
    background: $hui-bg-color-subtle;
    border-radius: $hui-radius-lg;

    &--empty {
      display: flex;
      align-items: center;
      justify-content: center;
    }
  }

  &__mark {
    width: 52rpx;
    height: 52rpx;
    opacity: 0.55;
  }

  &__main {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    margin-left: $hui-spacing-md;
  }

  &__title-row {
    display: flex;
    align-items: center;
  }

  &__title {
    flex: 1;
    min-width: 0;
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-semibold;
    line-height: $hui-line-height-tight;
    color: $hui-text-color;
  }

  &__state {
    flex-shrink: 0;
    margin-left: $hui-spacing-sm;
  }

  &__desc {
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-sm;
    line-height: $hui-line-height-tight;
    color: $hui-text-color-secondary;
  }

  &__foot {
    display: flex;
    align-items: center;
    margin-top: auto;
    padding-top: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-placeholder;
  }

  &__author {
    max-width: 34%;
    margin-right: $hui-spacing-sm;
    color: $hui-text-color-secondary;
  }

  &__stat {
    flex-shrink: 0;
    margin-right: $hui-spacing-sm;
  }

  &__time {
    flex: 1;
    min-width: 0;
    margin-left: auto;
    text-align: right;
  }
}
</style>
