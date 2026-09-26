<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';

import * as activityApi from '@/api/modules/activity';
import StateBlock from '@/components/StateBlock.vue';
import { useNavBack } from '@/composables/useNavBack';
import { usePagedList } from '@/composables/usePagedList';
import type { UserReplyCountDto, UserReplyDto } from '@/types/activity';
import { contentTypeLabel, detailTarget } from '@/utils/activity';
import { formatCount, formatTime } from '@/utils/format';

const router = useRouter();
const goBack = useNavBack();

const tabs: { value: string; label: string }[] = [
  { value: '', label: '全部' },
  { value: 'blog', label: '博客' },
  { value: 'forum', label: '主题' },
  { value: 'space', label: '动态' },
  { value: 'video', label: '视频' },
];

/** Core 的回复聚合按 contentType 筛选，数量单独一个 counts 端点 */
const contentType = ref('');
const counts = ref<UserReplyCountDto | null>(null);

const { items, loading, refreshing, finished, error, loaded, totalCount, load, reload, refresh } =
  usePagedList<UserReplyDto>((pageIndex, pageSize) =>
    activityApi.getReplies({ pageIndex, pageSize, contentType: contentType.value || undefined }),
  );

watch(contentType, () => void reload());

onMounted(() => {
  void activityApi
    .getReplyCounts()
    .then((result) => {
      counts.value = result;
    })
    .catch(() => undefined);
  void reload();
});

function tabLabel(tab: { value: string; label: string }): string {
  const count = tab.value ? counts.value?.byType[tab.value] : counts.value?.totalCount;
  return count ? `${tab.label} ${formatCount(count)}` : tab.label;
}

function openTarget(reply: UserReplyDto) {
  const target = detailTarget(reply.contentType, reply.targetId);
  if (reply.available && target) {
    void router.push(target);
  }
}
</script>

<template>
  <div class="reply-page">
    <van-nav-bar title="我的回复" left-arrow fixed placeholder @click-left="goBack" />

    <div class="reply-head card">
      <van-tabs v-model:active="contentType" shrink line-width="20">
        <van-tab v-for="tab in tabs" :key="tab.value" :name="tab.value" :title="tabLabel(tab)" />
      </van-tabs>
    </div>

    <div class="reply-body">
      <div class="reply-filter">
        <span>{{ contentType ? contentTypeLabel(contentType) : '全部' }}回复</span>
        <span v-if="loaded" class="reply-filter-count num">{{ totalCount }} 条</span>
      </div>

      <van-pull-refresh v-model="refreshing" @refresh="refresh">
        <StateBlock
          :loading="!loaded && !error"
          :error="error && !items.length"
          :empty="loaded && !error && items.length === 0"
          empty-text="还没有发表过回复"
          @retry="reload"
        >
          <van-list
            v-model:loading="loading"
            v-model:error="error"
            class="reply-list"
            :immediate-check="false"
            :finished="finished"
            error-text="加载失败，点击重试"
            finished-text="没有更多了"
            @load="load"
          >
            <article
              v-for="reply in items"
              :key="reply.id"
              class="reply-item card"
              :class="{ 'reply-item--off': !reply.available }"
            >
              <header class="reply-top">
                <span class="chip reply-type">{{ contentTypeLabel(reply.contentType) }}</span>
                <span class="reply-time">{{ formatTime(reply.createdAt) }}</span>
              </header>
              <p class="reply-content">{{ reply.content }}</p>
              <button
                type="button"
                class="reply-quote"
                :disabled="!reply.available"
                @click="openTarget(reply)"
              >
                <span class="reply-quote-label">回复</span>
                <span class="reply-quote-title">
                  {{
                    reply.available
                      ? `${reply.targetAuthorName ?? '社区用户'}：${reply.targetTitle ?? '内容'}`
                      : '该内容已下架或已删除'
                  }}
                </span>
              </button>
              <footer class="reply-metrics">
                <span class="metric">
                  <van-icon name="like-o" />
                  <span class="num">{{ formatCount(reply.likeCount) }}</span>
                </span>
                <span class="metric">
                  <van-icon name="comment-o" />
                  <span class="num">{{ formatCount(reply.replyCount) }}</span>
                </span>
              </footer>
            </article>
          </van-list>
        </StateBlock>
      </van-pull-refresh>
    </div>
  </div>
</template>

<style scoped>
.reply-page {
  min-height: 100%;
  padding: var(--h5-gap-md) var(--h5-gap-lg) var(--h5-page-bottom);
  background: var(--h5-bg);
}

.reply-head {
  overflow: hidden;
  padding: var(--h5-gap-xs) 0;
}

.reply-body {
  margin-top: var(--h5-gap-md);
}

.reply-filter {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding: 0 var(--h5-gap-xs) var(--h5-gap-sm);
  font-size: 15px;
}

.reply-filter-count {
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.reply-list {
  display: flex;
  flex-direction: column;
  gap: var(--h5-gap-md);
}

.reply-item {
  display: flex;
  flex-direction: column;
  gap: var(--h5-gap-sm);
  padding: var(--h5-gap-md) var(--h5-gap-lg) var(--h5-gap-lg);
}

.reply-top {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-sm);
}

.reply-type {
  flex: none;
}

.reply-time {
  margin-left: auto;
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

/* 回复正文按纯文本渲染，不解析 HTML */
.reply-content {
  margin: 0;
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 4;
  color: var(--h5-text);
  font-size: 14px;
  line-height: 22px;
  white-space: pre-wrap;
}

.reply-quote {
  display: flex;
  gap: var(--h5-gap-sm);
  overflow: hidden;
  padding: var(--h5-gap-sm) var(--h5-gap-md);
  border: 0;
  border-radius: var(--h5-radius-chip);
  background: var(--h5-fill);
  color: var(--h5-text-secondary);
  font-size: 13px;
  line-height: 20px;
  text-align: left;
}

.reply-quote:not(:disabled):active {
  opacity: 0.7;
}

.reply-quote-label {
  flex: none;
}

.reply-quote-title {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.reply-item--off .reply-quote {
  color: var(--h5-text-tertiary);
}

.reply-metrics {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-lg);
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.reply-metrics .metric {
  color: inherit;
}
</style>
