<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { showToast } from 'vant';

import { getTopics } from '@/api/modules/topic';
import { useCursorList } from '@/composables/useCursorList';
import type { TopicBriefDto, TopicDto } from '@/types/topic';
import { formatCount } from '@/utils/format';

/**
 * 发布内容时绑定话题（Core TopicBinding）。
 * 只提交话题 Id，标题与编码由 Core 侧按绑定关系回填，这里不做本地拼装。
 * 上限与 Core TopicLimits.MaxTopicsPerTarget 保持一致，前端不另立更严的规则。
 */
const MAX_TOPICS = 10;

const props = defineProps<{ modelValue: TopicBriefDto[] }>();

const emit = defineEmits<{ 'update:modelValue': [value: TopicBriefDto[]] }>();

const visible = ref(false);
const keyword = ref('');

const selectedIds = computed(() => new Set(props.modelValue.map((item) => item.id)));

const reachedLimit = computed(() => props.modelValue.length >= MAX_TOPICS);

/** 话题流是 (created_at, id) 双键游标，搜的是服务端 keyword，不分页不取总数 */
const topics = useCursorList<TopicDto>((cursor, size) =>
  getTopics({ keyword: keyword.value.trim() || undefined }, cursor, size),
);

let searchTimer: ReturnType<typeof setTimeout> | undefined;

watch(keyword, () => {
  if (searchTimer) {
    clearTimeout(searchTimer);
  }
  searchTimer = setTimeout(() => void topics.reload(), 300);
});

function open(): void {
  visible.value = true;
  if (!topics.loaded.value && !topics.loading.value) {
    void topics.load();
  }
}

function removeTopic(id: string): void {
  emit(
    'update:modelValue',
    props.modelValue.filter((item) => item.id !== id),
  );
}

function addTopic(topic: TopicDto): void {
  if (reachedLimit.value) {
    showToast(`最多绑定 ${MAX_TOPICS} 个话题`);
    return;
  }
  emit('update:modelValue', [...props.modelValue, { id: topic.id, name: topic.name, code: topic.code }]);
}

function onRowClick(topic: TopicDto): void {
  if (selectedIds.value.has(topic.id)) {
    removeTopic(topic.id);
    return;
  }
  addTopic(topic);
}
</script>

<template>
  <section class="hashtag-picker card">
    <div class="hashtag-picker__head">
      <van-icon name="label-o" />
      <span>话题</span>
      <span class="hashtag-picker__count num">{{ modelValue.length }}/{{ MAX_TOPICS }}</span>
    </div>

    <div class="hashtag-picker__chips">
      <van-tag
        v-for="topic in modelValue"
        :key="topic.id"
        class="hashtag-picker__chip"
        size="medium"
        closeable
        @close="removeTopic(topic.id)"
      >
        #{{ topic.name }}
      </van-tag>
      <button
        v-if="!reachedLimit"
        type="button"
        class="hashtag-picker__add"
        @click="open"
      >
        <van-icon name="plus" size="12" />
        添加话题
      </button>
    </div>

    <van-popup v-model:show="visible" position="bottom" round class="hashtag-popup" teleport="body">
      <div class="hashtag-popup__inner">
        <van-nav-bar title="选择话题" left-arrow @click-left="visible = false" />

        <van-search v-model="keyword" shape="round" placeholder="搜索话题名称或编码" />

        <div class="hashtag-popup__body">
          <van-list
            v-model:loading="topics.loading.value"
            v-model:error="topics.error.value"
            :immediate-check="false"
            :finished="topics.finished.value"
            error-text="加载失败，点击重试"
            finished-text="没有更多话题了"
            @load="topics.load"
          >
            <button
              v-for="topic in topics.items.value"
              :key="topic.id"
              type="button"
              class="hashtag-row"
              @click="onRowClick(topic)"
            >
              <div class="hashtag-row__main">
                <span class="hashtag-row__name">#{{ topic.name }}</span>
                <span class="hashtag-row__meta num">
                  {{ formatCount(topic.followerCount) }} 关注 · {{ formatCount(topic.contentCount) }} 内容
                </span>
              </div>
              <van-icon
                :name="selectedIds.has(topic.id) ? 'success' : 'plus'"
                :class="['hashtag-row__icon', { 'hashtag-row__icon--on': selectedIds.has(topic.id) }]"
                size="16"
              />
            </button>
          </van-list>

          <p v-if="topics.loaded.value && !topics.error.value && !topics.items.value.length" class="hashtag-popup__empty">
            {{ keyword.trim() ? '没有匹配的话题' : '还没有话题' }}
          </p>
        </div>
      </div>
    </van-popup>
  </section>
</template>

<style scoped>
.hashtag-picker {
  margin: var(--h5-gap-md) var(--h5-gap-lg) 0;
  padding: var(--h5-gap-md);
}

.hashtag-picker__head {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-xs);
  color: var(--h5-text-secondary);
  font-size: 14px;
}

.hashtag-picker__count {
  margin-left: auto;
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.hashtag-picker__chips {
  display: flex;
  flex-wrap: wrap;
  gap: var(--h5-gap-sm);
  margin-top: var(--h5-gap-sm);
}

.hashtag-picker__chip {
  max-width: 100%;
}

.hashtag-picker__add {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  min-height: 28px;
  padding: 0 var(--h5-gap-sm);
  border: 1px dashed var(--h5-border);
  border-radius: 14px;
  background: transparent;
  color: var(--h5-primary);
  font-size: 12px;
}

.hashtag-popup {
  height: 72%;
}

.hashtag-popup__inner {
  display: flex;
  flex-direction: column;
  height: 100%;
}

.hashtag-popup__body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
}

.hashtag-row {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-md);
  width: 100%;
  padding: var(--h5-gap-md) var(--h5-gap-lg);
  border: 0;
  border-bottom: 1px solid var(--h5-border);
  background: transparent;
  text-align: left;
}

.hashtag-row__main {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  flex: 1;
}

.hashtag-row__name {
  overflow: hidden;
  color: var(--h5-text);
  font-size: 14px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.hashtag-row__meta {
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.hashtag-row__icon {
  color: var(--h5-text-tertiary);
}

.hashtag-row__icon--on {
  color: var(--h5-primary);
}

.hashtag-popup__empty {
  margin: 0;
  padding: var(--h5-gap-xl);
  color: var(--h5-text-tertiary);
  font-size: 13px;
  text-align: center;
}
</style>
