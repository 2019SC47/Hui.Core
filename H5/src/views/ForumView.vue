<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';

import * as forumApi from '@/api/modules/forum';
import AuthorLine from '@/components/AuthorLine.vue';
import StateBlock from '@/components/StateBlock.vue';
import { usePagedList } from '@/composables/usePagedList';
import { useRequireLogin } from '@/composables/useRequireLogin';
import { useAuthorStore } from '@/stores/authors';
import type { ForumTopicDto } from '@/types/forum';
import { flattenBoards, type BoardOption } from '@/utils/forum';

const router = useRouter();
const requireLogin = useRequireLogin();
const authors = useAuthorStore();

const boards = ref<BoardOption[]>([]);
const activeBoard = ref('');
const keyword = ref('');

const { items, loading, refreshing, finished, error, loaded, totalCount, load, reload, refresh } =
  usePagedList<ForumTopicDto>((pageIndex, pageSize) =>
    forumApi.getTopics({
      pageIndex,
      pageSize,
      boardId: activeBoard.value || undefined,
      keyword: keyword.value.trim() || undefined,
    }),
  );

watch(
  items,
  (topics) => {
    void authors
      .ensure(topics.map((topic) => topic.authorId))
      .catch(() => undefined);
  },
  { deep: true },
);

watch(activeBoard, () => void reload());

onMounted(async () => {
  const tree = await forumApi.getBoardTree().catch(() => []);
  boards.value = flattenBoards(tree);
  await reload();
});
</script>

<template>
  <div class="page forum-page">
    <header class="forum-header">
      <h1 class="forum-title">论坛</h1>
      <span v-if="totalCount" class="forum-count">{{ totalCount }} 个主题</span>
    </header>

    <van-search
      v-model="keyword"
      shape="round"
      placeholder="搜索主题标题"
      @search="reload"
      @clear="reload"
    />

    <van-tabs v-model:active="activeBoard" shrink type="line" line-width="20">
      <van-tab title="全部" name="" />
      <van-tab v-for="board in boards" :key="board.id" :title="board.name" :name="board.id" />
    </van-tabs>

    <van-pull-refresh v-model="refreshing" @refresh="refresh">
      <StateBlock
        :loading="!loaded && !error"
        :error="error && !items.length"
        :empty="loaded && !error && items.length === 0"
        empty-text="该版块还没有主题"
        @retry="reload"
      >
        <van-list
          v-model:loading="loading"
          v-model:error="error"
          :immediate-check="false"
          :finished="finished"
          error-text="加载失败，点击重试"
          finished-text="没有更多了"
          @load="load"
        >
          <router-link
            v-for="topic in items"
            :key="topic.id"
            class="topic-row"
            :to="{ name: 'topic-detail', params: { id: topic.id } }"
          >
            <h2 class="topic-title">
              <span v-if="topic.isTop" class="topic-top">置顶</span>
              {{ topic.title }}
            </h2>
            <AuthorLine :user-id="topic.authorId" :created-at="topic.lastReplyAt || topic.createdAt" :link="false" />
            <div class="topic-metrics">
              <span>{{ topic.replyCount }} 回复</span>
              <span>{{ topic.viewCount }} 浏览</span>
              <span>{{ topic.likeCount }} 赞</span>
            </div>
          </router-link>
        </van-list>
      </StateBlock>
    </van-pull-refresh>

    <van-button
      class="forum-fab"
      round
      type="primary"
      icon="plus"
      @click="requireLogin() && router.push({ name: 'topic-new' })"
    />
  </div>
</template>

<style scoped>
.forum-page {
  padding-top: 12px;
}

.forum-header {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 8px;
}

.forum-title {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
}

.forum-count {
  color: var(--h5-text-secondary);
  font-size: 12px;
}

.forum-page :deep(.van-search) {
  padding: 4px 0 8px;
  background: none;
}

.forum-page :deep(.van-tabs__wrap) {
  margin-bottom: 4px;
}

.topic-row {
  display: block;
  padding: 12px 0;
  border-bottom: 1px solid var(--h5-border);
  color: inherit;
  text-decoration: none;
}

.topic-title {
  margin: 0 0 8px;
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  font-size: 16px;
  font-weight: 600;
  line-height: 1.5;
}

.topic-top {
  display: inline-block;
  margin-right: 4px;
  padding: 1px 4px;
  border: 1px solid var(--h5-primary);
  border-radius: 3px;
  color: var(--h5-primary);
  font-size: 11px;
  font-weight: 400;
  vertical-align: 2px;
}

.topic-metrics {
  display: flex;
  gap: 16px;
  margin-top: 6px;
  color: var(--h5-text-secondary);
  font-size: 12px;
}

.forum-fab {
  position: fixed;
  right: 16px;
  bottom: calc(58px + env(safe-area-inset-bottom) + 16px);
  z-index: 9;
  width: 48px;
  height: 48px;
  box-shadow: 0 4px 12px rgb(31 35 41 / 18%);
}
</style>
