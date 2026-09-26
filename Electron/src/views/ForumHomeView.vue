<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { ChatLineSquare, EditPen, Search } from '@element-plus/icons-vue';

import { getBoardTree, getTopics } from '@/api/modules/forum';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import UserBadge from '@/components/UserBadge.vue';
import type { ForumBoardDto, ForumBoardTreeDto, ForumTopicDto } from '@/types/forum';
import { formatCount, formatRelativeTime } from '@/utils/format';

/** 论坛首页：左侧板块树 + 右侧主题列表，对齐 Core /v1/forum/boards/tree 与 /v1/forum/topics */

const PAGE_SIZE = 20;

const router = useRouter();

const boardTree = ref<ForumBoardTreeDto[]>([]);
const selectedBoardId = ref('');
const topics = ref<ForumTopicDto[]>([]);
const total = ref(0);
const pageIndex = ref(1);
const keywordInput = ref('');
const keyword = ref('');
const loading = ref(false);
const loadingMore = ref(false);
const failed = ref(false);

const flatBoards = computed<ForumBoardDto[]>(() => {
  const list: ForumBoardDto[] = [];
  const walk = (nodes: ForumBoardTreeDto[]) => {
    for (const node of nodes) {
      list.push(node);
      walk(node.children);
    }
  };
  walk(boardTree.value);
  return list;
});

const currentBoard = computed(() => flatBoards.value.find((b) => b.id === selectedBoardId.value));
const boardNameMap = computed(() => new Map(flatBoards.value.map((b) => [b.id, b.name])));
const hasMore = () => topics.value.length < total.value;

async function loadBoards() {
  try {
    boardTree.value = await getBoardTree();
  } catch {
    boardTree.value = [];
  }
}

async function loadTopics(reset = false) {
  if (reset) {
    pageIndex.value = 1;
    loading.value = true;
  } else {
    loadingMore.value = true;
  }
  failed.value = false;
  try {
    const page = await getTopics({
      pageIndex: pageIndex.value,
      pageSize: PAGE_SIZE,
      boardId: selectedBoardId.value || undefined,
      keyword: keyword.value || undefined,
    });
    topics.value = pageIndex.value === 1 ? page.items : [...topics.value, ...page.items];
    total.value = page.totalCount;
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
    loadingMore.value = false;
  }
}

function search() {
  keyword.value = keywordInput.value.trim();
  void loadTopics(true);
}

function selectBoard(id: string) {
  selectedBoardId.value = id;
}

function loadMore() {
  pageIndex.value += 1;
  void loadTopics();
}

function openTopic(id: string) {
  void router.push({ name: 'forum-topic', params: { id } });
}

function createTopic() {
  void router.push({
    name: 'forum-edit',
    query: selectedBoardId.value ? { boardId: selectedBoardId.value } : undefined,
  });
}

watch(selectedBoardId, () => {
  keywordInput.value = '';
  keyword.value = '';
  void loadTopics(true);
});

onMounted(() => {
  void loadBoards();
  void loadTopics(true);
});
</script>

<template>
  <div class="forum-page">
    <aside class="board-sidebar glass-effect">
      <div class="sidebar-head">
        <h3 class="sidebar-title">板块分类</h3>
      </div>
      <button
        type="button"
        class="board-btn"
        :class="{ active: selectedBoardId === '' }"
        @click="selectBoard('')"
      >
        <span class="board-name">全部主题</span>
      </button>

      <div v-for="root in boardTree" :key="root.id" class="board-group">
        <div class="group-title">{{ root.name }}</div>
        <button
          v-for="child in root.children"
          :key="child.id"
          type="button"
          class="board-btn"
          :class="{ active: selectedBoardId === child.id }"
          @click="selectBoard(child.id)"
        >
          <span class="board-name">{{ child.name }}</span>
        </button>
      </div>
    </aside>

    <main class="forum-main">
      <header class="main-head">
        <div>
          <h2 class="page-title">{{ currentBoard?.name ?? '全部主题' }}</h2>
          <p class="page-subtitle">{{ currentBoard?.description ?? '交流探讨、答疑解惑' }}</p>
        </div>
        <div class="head-actions">
          <el-input
            v-model="keywordInput"
            class="search"
            size="small"
            placeholder="搜索主题..."
            :prefix-icon="Search"
            clearable
            @keyup.enter="search"
            @clear="search"
          />
          <el-button type="primary" size="small" :icon="EditPen" @click="createTopic">
            发帖
          </el-button>
        </div>
      </header>

      <StateLoading v-if="loading" :rows="6" />
      <StateError v-else-if="failed" description="主题加载失败" @retry="loadTopics(true)" />
      <StateEmpty
        v-else-if="!topics.length"
        :description="keyword ? `没有匹配「${keyword}」的主题` : '板块暂无主题'"
      />

      <template v-else>
        <div class="topic-list">
          <article
            v-for="topic in topics"
            :key="topic.id"
            class="card glass-effect"
            @click="openTopic(topic.id)"
          >
            <div class="card-title-row">
              <span v-if="topic.isTop" class="badge badge-top">置顶</span>
              <span v-if="topic.status === 3" class="badge badge-closed">已关闭</span>
              <h3 class="title ellipsis-1">{{ topic.title }}</h3>
            </div>
            <div class="meta-row">
              <span v-if="!selectedBoardId && boardNameMap.get(topic.boardId)" class="board-tag">
                {{ boardNameMap.get(topic.boardId) }}
              </span>
              <UserBadge :user-id="topic.authorId" :size="20" />
              <span class="dot">·</span>
              <span>{{ formatRelativeTime(topic.createdAt) }}</span>
              <span class="dot">·</span>
              <span>{{ formatCount(topic.viewCount) }} 查看</span>
              <span class="dot">·</span>
              <span>{{ formatCount(topic.replyCount) }} 回复</span>
              <span class="dot">·</span>
              <span>{{ formatCount(topic.likeCount) }} 点赞</span>
            </div>
          </article>
        </div>

        <div v-if="hasMore()" class="load-more">
          <el-button :loading="loadingMore" @click="loadMore">加载更多</el-button>
        </div>
      </template>
    </main>
  </div>
</template>


<style scoped>
.forum-page {
  height: 100%;
  display: flex;
  background: var(--bg-app);
}

.board-sidebar {
  width: 220px;
  flex: none;
  border-right: 1px solid var(--border-line);
  padding: 16px 12px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.sidebar-head {
  padding: 4px 8px 8px;
}

.sidebar-title {
  margin: 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-secondary);
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.board-btn {
  display: flex;
  align-items: center;
  width: 100%;
  padding: 8px 12px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--text-primary);
  font-size: 13px;
  cursor: pointer;
  text-align: left;
  transition: all 0.15s ease;
}

.board-btn:hover {
  background: var(--bg-hover);
}

.board-btn.active {
  background: var(--bg-active);
  color: var(--el-color-primary);
  font-weight: 600;
}

.board-group {
  margin-top: 10px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.group-title {
  padding: 6px 8px 2px;
  font-size: 11px;
  font-weight: 600;
  color: var(--text-placeholder);
}

.forum-main {
  flex: 1;
  min-width: 0;
  overflow-y: auto;
  padding: 20px 24px 32px;
  display: flex;
  flex-direction: column;
  gap: 16px;
  max-width: 900px;
}

.main-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.head-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.search {
  width: 200px;
}

.topic-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 14px 18px;
  border: 1px solid var(--border-line);
  border-radius: 12px;
  cursor: pointer;
  transition: transform 0.15s ease, box-shadow 0.15s ease;
}

.card:hover {
  transform: translateY(-2px);
  box-shadow: var(--shadow-md);
}

.card-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--text-primary);
}

.badge {
  padding: 2px 6px;
  border-radius: 4px;
  font-size: 11px;
  font-weight: 600;
}

.badge-top {
  background: rgba(255, 102, 102, 0.15);
  color: #ff4d4f;
}

.badge-closed {
  background: var(--bg-panel-subtle);
  color: var(--text-secondary);
}

.meta-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 11px;
  color: var(--text-secondary);
}

.meta-row .dot {
  opacity: 0.5;
}

.board-tag {
  padding: 1px 6px;
  border-radius: 4px;
  background: var(--bg-panel-subtle);
  color: var(--el-color-primary);
  font-weight: 500;
}

.load-more {
  display: flex;
  justify-content: center;
  padding: 8px 0;
}
</style>

