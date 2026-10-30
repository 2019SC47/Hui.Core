<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';

import type { UserContentActivityDto } from '@/types/activity';
import { contentTypeLabel, detailTarget } from '@/utils/activity';
import { formatTime } from '@/utils/format';
import AuthorLine from './AuthorLine.vue';

const props = defineProps<{
  item: UserContentActivityDto;
  /** 记录动作的中文前缀：点赞于 / 收藏于 / 访问于 */
  action: string;
  /** 仅浏览历史开启：左滑出删除钮，likes / favorites 没有单条删除接口 */
  deletable?: boolean;
  removing?: boolean;
}>();
const emit = defineEmits<{
  remove: [];
}>();

const target = computed(() =>
  props.item.available ? detailTarget(props.item.contentType, props.item.contentId) : null,
);
const timeText = computed(() => formatTime(props.item.at));
/** 作者可能已注销或内容无作者，缺位时只留类型与时间 */
const hasAuthor = computed(() => Boolean(props.item.authorId || props.item.authorName));
const hasCover = computed(() => props.item.available && Boolean(props.item.cover));
</script>

<template>
  <van-swipe-cell :disable-swipe="!deletable">
    <component
      :is="target ? RouterLink : 'div'"
      class="activity-item"
      :class="{ 'activity-item--off': !item.available, 'activity-item--wide': !hasCover }"
      v-bind="target ? { to: target } : {}"
    >
      <div class="activity-main">
        <h2 class="activity-title">{{ item.available ? item.title || '未命名内容' : '内容已下架或已删除' }}</h2>
        <p v-if="item.available && item.summary" class="activity-summary">{{ item.summary }}</p>
        <div class="activity-foot">
          <AuthorLine
            v-if="hasAuthor"
            :user-id="item.authorId ?? ''"
            :name="item.authorName"
            :avatar="item.authorAvatar"
            :link="false"
          />
          <span class="chip activity-type">{{ contentTypeLabel(item.contentType) }}</span>
          <span class="activity-time">{{ action }} {{ timeText }}</span>
        </div>
      </div>
      <van-image
        v-if="item.available && item.cover"
        class="activity-cover"
        :src="item.cover"
        fit="cover"
      />
    </component>
    <template #right>
      <van-button
        v-if="deletable"
        square
        type="danger"
        class="activity-del"
        :disabled="removing"
        @click="emit('remove')"
      >
        {{ removing ? '正在删除' : '删除' }}
      </van-button>
    </template>
  </van-swipe-cell>
</template>

<style scoped>
.activity-item {
  display: grid;
  grid-template-columns: 1fr 84px;
  gap: var(--h5-gap-md);
  padding: var(--h5-gap-md) var(--h5-gap-lg);
  border-bottom: 1px solid var(--h5-hairline);
  background: var(--h5-card);
  color: inherit;
  text-decoration: none;
}

.activity-item:active {
  background: var(--h5-fill);
}

/* 封面缺位或内容失效时正文铺满，与博客行一致 */
.activity-item--wide {
  grid-template-columns: 1fr;
}

.activity-item--off {
  background: var(--h5-bg);
}

.activity-item--off:active {
  background: var(--h5-bg);
}

.activity-item--off .activity-title {
  color: var(--h5-text-tertiary);
  font-weight: 400;
}

.activity-main {
  display: flex;
  flex-direction: column;
  gap: var(--h5-gap-sm);
  min-width: 0;
}

.activity-title {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  margin: 0;
  color: var(--h5-text);
  font-size: 15px;
  font-weight: 600;
  line-height: 22px;
}

.activity-summary {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  margin: 0;
  color: var(--h5-text-secondary);
  font-size: 13px;
  line-height: 20px;
}

.activity-foot {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-sm);
  min-width: 0;
}

.activity-foot :deep(.author-line) {
  flex: 1;
  min-width: 0;
}

.activity-type {
  flex: none;
}

.activity-time {
  flex: none;
  margin-left: auto;
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.activity-cover {
  width: 84px;
  height: 63px;
  /* 小缩略图跟按钮同一档圆角，16px 的卡片档用在这种 84px 块上会把圆角吃进画面 */
  border-radius: var(--h5-radius-btn);
  background: var(--h5-fill);
}

.activity-del {
  height: 100%;
}
</style>
