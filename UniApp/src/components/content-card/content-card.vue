<template>
  <view class="content-card" :class="{ 'content-card--off': !available }" hover-class="hui-press" @tap="open">
    <view class="content-card__main">
      <text class="content-card__title">{{ available ? title || summary || '内容详情' : '内容已失效或已被删除' }}</text>
      <text v-if="available && title && summary" class="content-card__summary">{{ summary }}</text>
      <view class="content-card__chips">
        <text class="hui-chip is-pill content-card__type">{{ typeText }}</text>
        <text v-if="available && tagText" class="hui-chip is-pill is-accent content-card__tag">{{ tagText }}</text>
        <text v-if="!available" class="hui-chip is-pill content-card__off">已失效</text>
      </view>
      <view class="content-card__foot">
        <view class="content-card__who">
          <user-avatar class="content-card__avatar" :user-id="authorId" :size="40" />
          <text class="content-card__author hui-ellipsis">{{ authorName || '未知作者' }}</text>
          <text v-if="timeText" class="content-card__dot">·</text>
          <text v-if="timeText" class="content-card__time">{{ timeText }}</text>
        </view>
        <view
          v-if="actionable"
          class="content-card__action"
          :class="{ 'content-card__action--busy': acting }"
          hover-class="hui-press"
          @tap.stop="emit('action')"
        >
          {{ acting ? '处理中…' : actionText }}
        </view>
      </view>
    </view>
    <image v-if="available && cover" class="content-card__cover" :src="toFileUrl(cover)" mode="aspectFill" />
  </view>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { RECOMMEND_CONTENT_TYPE_TEXT } from '@/api/recommend';
import { contentDetailUrl } from '@/utils/content-route';
import { toFileUrl } from '@/utils/format';
import { navigateTo } from '@/utils/navigate';
import { showToast } from '@/utils/ui';

const props = defineProps<{
  contentType: string;
  contentId: string;
  title?: string;
  summary?: string;
  cover?: string;
  authorId?: string;
  authorName?: string;
  /** 时间文案由页面按业务语义算好：推荐流用发布时间，聚合列表用点赞 / 收藏时间。 */
  timeText?: string;
  /** 推荐流给推荐理由，聚合列表给内容类型以外的补充说明。 */
  tagText?: string;
  available?: boolean;
  /** 行尾的次要动作，语义由页面决定：推荐流是「不感兴趣」，收藏夹是「移出」。 */
  actionable?: boolean;
  actionText?: string;
  acting?: boolean;
}>();

const emit = defineEmits<{ action: [] }>();

const typeText = computed(() => RECOMMEND_CONTENT_TYPE_TEXT[props.contentType] ?? '内容');

function open(): void {
  if (!props.available) {
    showToast('内容已失效');
    return;
  }

  const url = contentDetailUrl(props.contentType, props.contentId);
  if (!url) {
    showToast(`${typeText.value}内容暂未接入客户端`);
    return;
  }

  navigateTo(url);
}
</script>

<style lang="scss" scoped>
.content-card {
  display: flex;
  padding: $hui-spacing-base;
  background: $hui-bg-color;
  border: $hui-hairline;
  border-radius: $hui-radius-lg;

  &--off {
    background: $hui-bg-color-subtle;
  }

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

  &--off &__title {
    font-weight: $hui-font-weight-regular;
    color: $hui-text-color-secondary;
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

  &__chips {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    margin-top: $hui-spacing-sm;
  }

  &__type {
    margin-right: $hui-spacing-xs;
  }

  &__tag {
    margin-right: $hui-spacing-xs;
  }

  &__off {
    color: $hui-text-color-placeholder;
  }

  &__foot {
    display: flex;
    align-items: center;
    margin-top: $hui-spacing-sm;
  }

  &__who {
    display: flex;
    align-items: center;
    flex: 1;
    min-width: 0;
  }

  &__avatar {
    margin-right: $hui-spacing-xs;
  }

  &__author {
    max-width: 260rpx;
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

  &__action {
    flex-shrink: 0;
    margin-left: $hui-spacing-sm;
    padding: 0 $hui-spacing-sm;
    font-size: $hui-font-size-xs;
    line-height: 52rpx;
    color: $hui-text-color-placeholder;

    &--busy {
      color: $hui-text-color-disabled;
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
