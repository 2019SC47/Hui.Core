<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';

import * as forumApi from '@/api/modules/forum';
import AuthorLine from '@/components/AuthorLine.vue';
import StateBlock from '@/components/StateBlock.vue';
import { usePagedList } from '@/composables/usePagedList';
import { useAuthorStore } from '@/stores/authors';
import type { ForumTopicDto } from '@/types/forum';
import { flattenBoards, type BoardOption } from '@/utils/forum';

const authors = useAuthorStore();

const boards = ref<BoardOption[]>([]);
const activeBoard = ref('');
const keyword = ref('');

const boardNames = computed(() => new Map(boards.value.map((board) => [board.id, board.name])));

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
  <div class="forum-page">
    <header class="cover cover--slim">
      <div class="page-head">
        <h1 class="page-title">论坛</h1>
        <span v-if="totalCount" class="page-count num">{{ totalCount }} 个主题</span>
      </div>
      <van-search
        v-model="keyword"
        class="cover-search"
        placeholder="搜索主题标题"
        @search="reload"
        @clear="reload"
      />
    </header>

    <div class="page page--flush">
      <van-tabs v-model:active="activeBoard" shrink class="board-tabs">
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
            class="card-list"
            :immediate-check="false"
            :finished="finished"
            error-text="加载失败，点击重试"
            finished-text="没有更多了"
            @load="load"
          >
            <router-link
              v-for="topic in items"
              :key="topic.id"
              class="topic-card card"
              :to="{ name: 'topic-detail', params: { id: topic.id } }"
            >
              <div v-if="topic.isTop || boardNames.get(topic.boardId)" class="topic-tags">
                <span v-if="topic.isTop" class="chip chip--accent">置顶</span>
                <span v-if="boardNames.get(topic.boardId)" class="chip">{{
                  boardNames.get(topic.boardId)
                }}</span>
              </div>
              <h2 class="topic-title">{{ topic.title }}</h2>
              <AuthorLine
                :user-id="topic.authorId"
                :created-at="topic.lastReplyAt || topic.createdAt"
                :link="false"
              />
              <div class="topic-foot">
                <div class="topic-metrics">
                  <span class="metric">
                    <van-icon name="chat-o" />
                    <span class="num">{{ topic.replyCount }}</span>
                  </span>
                  <span class="metric">
                    <van-icon name="eye-o" />
                    <span class="num">{{ topic.viewCount }}</span>
                  </span>
                  <span class="metric">
                    <van-icon name="like-o" />
                    <span class="num">{{ topic.likeCount }}</span>
                  </span>
                </div>
              </div>
            </router-link>
          </van-list>
        </StateBlock>
      </van-pull-refresh>
    </div>
  </div>
</template>

<style scoped>
.cover-search {
  --van-search-content-background: rgb(255 255 255 / 22%);
  --van-search-left-icon-color: rgb(255 255 255 / 85%);
  --van-field-input-text-color: var(--h5-on-cover);
  --van-field-placeholder-text-color: rgb(255 255 255 / 75%);

  padding: var(--h5-gap-xs) 0 0;
}

.cover-search :deep(.van-field__control) {
  font-size: 13px;
}

.board-tabs {
  margin-bottom: var(--h5-gap-md);
}

.topic-card {
  display: block;
  padding: var(--h5-gap-md);
  color: inherit;
  text-decoration: none;
}

.topic-card:active {
  background: var(--h5-fill);
}

.topic-tags {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-xs);
  margin-bottom: var(--h5-gap-sm);
}

.topic-title {
  margin: 0 0 var(--h5-gap-sm);
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  font-size: 16px;
  font-weight: 600;
  line-height: 24px;
}

.topic-foot {
  display: flex;
  align-items: center;
  margin-top: var(--h5-gap-sm);
  padding-top: var(--h5-gap-sm);
  border-top: 1px solid var(--h5-hairline);
}

.topic-metrics {
  display: flex;
  align-items: center;
}
</style>
