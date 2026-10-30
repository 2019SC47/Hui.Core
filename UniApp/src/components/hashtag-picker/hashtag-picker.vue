<template>
  <view class="hashtag-picker" :class="{ 'hashtag-picker--inset': inset }">
    <view class="hashtag-picker__head">
      <text class="hashtag-picker__title">话题</text>
      <text class="hashtag-picker__count">{{ modelValue.length }}/{{ MAX_TOPICS }}</text>
    </view>

    <view class="hashtag-picker__chips">
      <view v-for="topic in modelValue" :key="topic.id" class="hashtag-picker__chip">
        <text class="hashtag-picker__chip-text">#{{ topic.name }}</text>
        <view class="hashtag-picker__chip-del" hover-class="hui-press-dark" @tap="removeTopic(topic.id)">
          <view class="hui-icon is-xs hui-icon--close" />
        </view>
      </view>

      <view
        v-if="modelValue.length < MAX_TOPICS"
        class="hashtag-picker__add"
        hover-class="hui-press"
        @tap="open"
      >
        <view class="hui-icon is-xs hui-icon--plus hashtag-picker__add-icon" />
        <text class="hashtag-picker__add-text">添加话题</text>
      </view>
    </view>

    <view v-if="visible" class="hashtag-picker__mask" @tap="close">
      <view class="hashtag-picker__sheet" @tap.stop>
        <view class="hashtag-picker__sheet-head">
          <text class="hashtag-picker__sheet-title">选择话题</text>
          <view class="hashtag-picker__sheet-close" hover-class="hui-press" @tap="close">
            <view class="hui-icon is-sm hui-icon--close" />
          </view>
        </view>

        <view class="hashtag-picker__search">
          <input
            v-model="keyword"
            class="hashtag-picker__search-input"
            placeholder="搜索话题名称或编码"
            placeholder-class="hashtag-picker__placeholder"
            confirm-type="search"
            @confirm="search"
          />
        </view>

        <scroll-view class="hashtag-picker__list" scroll-y>
          <view
            v-for="topic in items"
            :key="topic.id"
            class="hashtag-picker__row"
            hover-class="hui-press"
            @tap="onRowTap(topic)"
          >
            <view class="hashtag-picker__row-main">
              <text class="hashtag-picker__row-name">#{{ topic.name }}</text>
              <text class="hashtag-picker__row-meta">
                {{ topic.followerCount }} 关注 · {{ topic.contentCount }} 内容
              </text>
            </view>
            <text
              class="hashtag-picker__row-state"
              :class="{ 'is-on': selectedIdList.includes(topic.id) }"
            >
              {{ selectedIdList.includes(topic.id) ? '已选' : '选择' }}
            </text>
          </view>

          <view v-if="loading" class="hashtag-picker__hint">加载中…</view>
          <view v-else-if="error" class="hashtag-picker__hint" hover-class="hui-press" @tap="search">
            加载失败，点击重试
          </view>
          <view v-else-if="!items.length" class="hashtag-picker__hint">
            {{ keyword.trim() ? '没有匹配的话题' : '还没有话题' }}
          </view>
          <view v-else-if="hasMore" class="hashtag-picker__more" hover-class="hui-press" @tap="loadMore">
            加载更多
          </view>
        </scroll-view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';

import { listTopics, type Topic, type TopicBrief } from '@/api/topic';
import { showToast } from '@/utils/ui';

/**
 * 发布内容时绑定话题（Core TopicBinding）。
 * 只回传话题 Id，名称与编码由 Core 按绑定关系回填，这里不做本地拼装。
 * 上限与 Core TopicLimits.MaxTopicsPerTarget 一致，前端不另立更严的规则。
 */
const MAX_TOPICS = 10;
const SEARCH_DEBOUNCE_MS = 300;

/** inset：页面自身不留左右内边距（博客/论坛发帖页靠 .block 各自撑边），此时由组件补页边距。 */
const props = withDefaults(defineProps<{ modelValue: TopicBrief[]; inset?: boolean }>(), {
  inset: false,
});

const emit = defineEmits<{ 'update:modelValue': [value: TopicBrief[]] }>();

const visible = ref(false);
const keyword = ref('');
const items = ref<Topic[]>([]);
const loading = ref(false);
const error = ref(false);
const hasMore = ref(false);
const cursor = ref<string | undefined>(undefined);
/** 只认最后一次搜索的结果，避免先发的慢请求把后发的覆盖掉。 */
let searchSeq = 0;
let debounceTimer: ReturnType<typeof setTimeout> | undefined;

const selectedIdList = computed(() => props.modelValue.map((item) => item.id));

function removeTopic(id: string): void {
  emit(
    'update:modelValue',
    props.modelValue.filter((item) => item.id !== id)
  );
}

function addTopic(topic: Topic): void {
  if (props.modelValue.length >= MAX_TOPICS) {
    showToast(`最多绑定 ${MAX_TOPICS} 个话题`);
    return;
  }
  emit('update:modelValue', [...props.modelValue, { id: topic.id, name: topic.name, code: topic.code }]);
}

function onRowTap(topic: Topic): void {
  if (selectedIdList.value.includes(topic.id)) {
    removeTopic(topic.id);
    return;
  }
  addTopic(topic);
}

async function fetchPage(reset: boolean): Promise<void> {
  const seq = ++searchSeq;
  loading.value = true;
  error.value = false;
  try {
    const page = await listTopics(
      { keyword: keyword.value.trim() || undefined },
      reset ? undefined : cursor.value
    );
    if (seq !== searchSeq) {
      return;
    }
    items.value = reset ? page.items : [...items.value, ...page.items];
    cursor.value = page.nextCursor ?? undefined;
    hasMore.value = Boolean(page.nextCursor) && page.items.length > 0;
  } catch {
    if (seq !== searchSeq) {
      return;
    }
    error.value = true;
    if (reset) {
      items.value = [];
    }
  } finally {
    if (seq === searchSeq) {
      loading.value = false;
    }
  }
}

function search(): void {
  cursor.value = undefined;
  void fetchPage(true);
}

function loadMore(): void {
  if (loading.value || !hasMore.value) {
    return;
  }
  void fetchPage(false);
}

function open(): void {
  visible.value = true;
  if (!items.value.length && !loading.value) {
    search();
  }
}

function close(): void {
  visible.value = false;
}

/** 输入停顿后再问服务端：话题列表是游标流，逐字发请求没有意义。 */
watch(keyword, () => {
  if (debounceTimer) {
    clearTimeout(debounceTimer);
  }
  debounceTimer = setTimeout(() => search(), SEARCH_DEBOUNCE_MS);
});
</script>

<style lang="scss" scoped>
.hashtag-picker {
  margin-bottom: $hui-spacing-sm;
  padding: $hui-spacing-base;
  background: $hui-bg-color;
  border: $hui-hairline;
  border-radius: $hui-radius-lg;

  &--inset {
    margin: 0 $hui-gap-page-x $hui-spacing-sm;
  }

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  &__title {
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-semibold;
    color: $hui-text-color;
  }

  &__count {
    font-size: $hui-font-size-xs;
    color: $hui-text-color-placeholder;
  }

  &__chips {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    margin-top: $hui-spacing-sm;
  }

  &__chip {
    display: flex;
    align-items: center;
    max-width: 100%;
    margin: 0 $hui-spacing-xs $hui-spacing-xs 0;
    padding: 0 $hui-spacing-xs 0 $hui-spacing-sm;
    background: $hui-color-primary-light;
    border-radius: $hui-radius-pill;
  }

  &__chip-text {
    overflow: hidden;
    font-size: $hui-font-size-sm;
    color: $hui-color-primary-text;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__chip-del {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 40rpx;
    height: 40rpx;
  }

  &__add {
    display: flex;
    align-items: center;
    margin-bottom: $hui-spacing-xs;
    padding: 0 $hui-spacing-sm;
    height: 48rpx;
    border: 2rpx dashed $hui-border-color-strong;
    border-radius: $hui-radius-pill;
  }

  &__add-icon {
    opacity: 0.7;
  }

  &__add-text {
    margin-left: 4rpx;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }

  &__mask {
    position: fixed;
    top: 0;
    right: 0;
    bottom: 0;
    left: 0;
    z-index: 90;
    display: flex;
    align-items: flex-end;
    background: rgba(26, 28, 33, 0.45);
  }

  &__sheet {
    display: flex;
    flex-direction: column;
    width: 100%;
    max-height: 72vh;
    padding-bottom: env(safe-area-inset-bottom);
    background: $hui-bg-color;
    border-radius: $hui-radius-sheet $hui-radius-sheet 0 0;
  }

  &__sheet-head {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    height: $hui-tap-height;
    border-bottom: $hui-hairline;
  }

  &__sheet-title {
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-semibold;
    color: $hui-text-color;
  }

  &__sheet-close {
    position: absolute;
    right: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 88rpx;
    height: $hui-tap-height;
  }

  &__search {
    padding: $hui-spacing-sm $hui-gap-page-x;
  }

  &__search-input {
    height: $hui-control-height;
    padding: 0 $hui-spacing-base;
    background: $hui-bg-color-subtle;
    border-radius: $hui-radius-pill;
    font-size: $hui-font-size-base;
    color: $hui-text-color;
  }

  &__placeholder {
    color: $hui-text-color-placeholder;
  }

  &__list {
    flex: 1;
    min-height: 0;
  }

  &__row {
    display: flex;
    align-items: center;
    padding: $hui-spacing-base $hui-gap-page-x;
    border-bottom: $hui-hairline;
  }

  &__row-main {
    flex: 1;
    min-width: 0;
  }

  &__row-name {
    display: block;
    overflow: hidden;
    font-size: $hui-font-size-base;
    color: $hui-text-color;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__row-meta {
    display: block;
    margin-top: 4rpx;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-placeholder;
  }

  &__row-state {
    margin-left: $hui-spacing-sm;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;

    &.is-on {
      color: $hui-color-primary;
    }
  }

  &__hint,
  &__more {
    padding: $hui-spacing-lg 0;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-placeholder;
    text-align: center;
  }

  &__more {
    color: $hui-color-primary;
  }
}
</style>
