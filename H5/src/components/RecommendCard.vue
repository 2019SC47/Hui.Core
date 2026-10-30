<script setup lang="ts">
import { computed } from 'vue';

import type { RecommendItemDto } from '@/types/feed';
import {
  FEED_DETAIL_ROUTE,
  FEED_TYPE_ICON,
  FEED_TYPE_LABEL,
  feedCardSummary,
  feedCardTitle,
  toFeedContentType,
} from '@/utils/feed';
import AuthorLine from './AuthorLine.vue';

const props = defineProps<{
  item: RecommendItemDto;
  hideable?: boolean;
  hiding?: boolean;
}>();

const emit = defineEmits<{ hide: [] }>();

/** 接口层已按白名单出清，这里再算一次是为了模板有确定的类型；拿不到承接页时整张卡片不渲染 */
const type = computed(() => toFeedContentType(props.item.contentType));
const routeName = computed(() => (type.value ? FEED_DETAIL_ROUTE[type.value] : ''));
const typeLabel = computed(() => (type.value ? FEED_TYPE_LABEL[type.value] : ''));
const typeIcon = computed(() => (type.value ? FEED_TYPE_ICON[type.value] : ''));
const title = computed(() => feedCardTitle(props.item));
const summary = computed(() => feedCardSummary(props.item));
</script>

<template>
  <article v-if="type" class="rc card">
    <router-link
      class="rc-link"
      :to="{ name: routeName, params: { id: item.contentId } }"
      :data-track-id="item.contentId"
      :data-track-type="item.contentType"
    >
      <div class="rc-cover">
        <van-image v-if="item.cover" class="rc-cover__img" :src="item.cover" fit="cover" />
        <span v-else class="rc-cover__img rc-cover__img--empty">
          <i class="iconfont" :class="typeIcon" />
        </span>
        <span class="rc-badge">{{ typeLabel }}</span>
      </div>
      <div class="rc-body">
        <span v-if="item.reason" class="chip chip--accent rc-reason">{{ item.reason }}</span>
        <h3 class="rc-title">{{ title || '未命名内容' }}</h3>
        <p v-if="summary" class="rc-summary">{{ summary }}</p>
        <AuthorLine
          v-if="item.authorId"
          class="rc-author"
          :user-id="item.authorId"
          :name="item.authorName"
          :avatar="item.authorAvatar"
          :created-at="item.publishedAt"
          :link="false"
        />
      </div>
    </router-link>
    <button
      v-if="hideable"
      type="button"
      class="rc-hide"
      :disabled="hiding"
      @click="emit('hide')"
    >
      {{ hiding ? '正在提交' : '不感兴趣' }}
    </button>
  </article>
</template>

<style scoped>
.rc {
  padding: var(--h5-gap-md);
  color: inherit;
}

.rc-link {
  display: grid;
  grid-template-columns: 104px 1fr;
  gap: var(--h5-gap-md);
  color: inherit;
  text-decoration: none;
}

.rc-link:active {
  background: var(--h5-fill);
}

.rc-hide {
  display: flex;
  align-items: center;
  min-height: 44px;
  margin-top: var(--h5-gap-xs);
  margin-left: calc(104px + var(--h5-gap-md));
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--h5-text-tertiary);
  font-size: 13px;
  line-height: 20px;
}

.rc-hide:disabled {
  opacity: 0.45;
}

.rc-cover {
  position: relative;
  overflow: hidden;
  height: 78px;
  border-radius: var(--h5-radius-btn);
}

.rc-cover__img {
  display: block;
  width: 100%;
  height: 100%;
  background: var(--h5-fill);
}

/* 无封面落中性暗面纯色 + 类型字形，不编图形素材 */
.rc-cover__img--empty {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--h5-text-tertiary);
  font-size: 22px;
}

.rc-badge {
  position: absolute;
  left: 6px;
  bottom: 6px;
  padding: 0 6px;
  border-radius: var(--h5-radius-chip);
  background: rgb(24 25 28 / 62%);
  color: #fff;
  font-size: 11px;
  line-height: 18px;
}

.rc-body {
  display: flex;
  flex-direction: column;
  gap: var(--h5-gap-xs);
  min-width: 0;
}

.rc-reason {
  align-self: flex-start;
  font-size: 11px;
}

.rc-title {
  display: -webkit-box;
  margin: 0;
  overflow: hidden;
  color: var(--h5-text);
  font-size: 15px;
  font-weight: 600;
  line-height: 22px;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.rc-summary {
  margin: 0;
  overflow: hidden;
  color: var(--h5-text-secondary);
  font-size: 13px;
  line-height: 18px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.rc-author {
  margin-top: auto;
  font-size: 12px;
}
</style>
