<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import { Search } from '@element-plus/icons-vue';

import PageContainer from '@/components/PageContainer.vue';
import Pagination from '@/components/Pagination.vue';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import UserBadge from '@/components/UserBadge.vue';
import { getBoards, getTopics } from '@/api/modules/forum';
import { formatRelativeTime } from '@/utils/format';
import { useAuthStore } from '@/stores/auth';
import type { ForumBoardDto, ForumTopicDto } from '@/types/forum';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();

const PAGE_SIZE = 20;

const boards = ref<ForumBoardDto[]>([]);
const topics = ref<ForumTopicDto[]>([]);
const total = ref(0);
const pageIndex = ref(1);
const keywordInput = ref('');
const keyword = ref('');
const loading = ref(false);
const loadFailed = ref(false);

const boardId = computed(() => (typeof route.params.boardId === 'string' ? route.params.boardId : ''));
const currentBoard = computed(() => boards.value.find((b) => b.id === boardId.value));
const boardNameMap = computed(() => new Map(boards.value.map((b) => [b.id, b.name])));

async function loadBoards() {
  // 失败提示由 http 拦截器统一弹出，侧栏不阻塞主题列表
  try {
    boards.value = await getBoards();
  } catch {
    boards.value = [];
  }
}

async function loadTopics() {
  loading.value = true;
  loadFailed.value = false;
  try {
    const page = await getTopics({
      pageIndex: pageIndex.value,
      pageSize: PAGE_SIZE,
      boardId: boardId.value || undefined,
      keyword: keyword.value || undefined,
    });
    topics.value = page.items;
    total.value = page.totalCount;
  } catch {
    loadFailed.value = true;
  } finally {
    loading.value = false;
  }
}

watch(boardId, () => {
  pageIndex.value = 1;
  keyword.value = '';
  keywordInput.value = '';
  loadTopics();
});

onMounted(() => {
  loadBoards();
  loadTopics();
});

function goBoard(id: string) {
  if (id === boardId.value) return;
  router.push(id ? `/forum/board/${id}` : '/forum');
}

function goTopic(id: string) {
  router.push(`/forum/topic/${id}`);
}

function doSearch() {
  keyword.value = keywordInput.value.trim();
  pageIndex.value = 1;
  loadTopics();
}

function handlePageChange(page: number) {
  pageIndex.value = page;
  loadTopics();
}

function goNew() {
  if (!auth.isLogin) {
    ElMessage.warning('请先登录');
    router.push({ path: '/login', query: { redirect: '/forum/new' } });
    return;
  }
  router.push({ name: 'forum-new' });
}
</script>

<template>
  <PageContainer>
    <div class="forum-head">
      <h1 class="page-title">{{ currentBoard ? currentBoard.name : '论坛' }}</h1>
      <div class="head-search">
        <input v-model="keywordInput" type="text" placeholder="搜索主题" @keyup.enter="doSearch" />
        <button type="button" class="search-btn" @click="doSearch">
          <el-icon :size="14" color="#fff"><Search /></el-icon>
        </button>
      </div>
      <button type="button" class="new-btn" @click="goNew">发帖</button>
    </div>

    <div class="forum-card">
      <aside class="board-side">
        <button type="button" class="board-item" :class="{ active: !boardId }" @click="goBoard('')">
          全部
        </button>
        <button
          v-for="board in boards"
          :key="board.id"
          type="button"
          class="board-item"
          :class="{ active: board.id === boardId }"
          @click="goBoard(board.id)"
        >
          <span class="board-name">{{ board.name }}</span>
          <span v-if="board.description" class="board-desc ellipsis-1">{{ board.description }}</span>
        </button>
      </aside>

      <main class="topic-main">
        <StateLoading v-if="loading" :rows="8" />
        <StateError v-else-if="loadFailed" @retry="loadTopics" />
        <template v-else>
          <StateEmpty v-if="!topics.length" :description="boardId ? '该版块暂无主题，来发第一帖' : '暂无主题，来发第一帖'" />
          <ul v-else class="topic-list">
            <li v-for="topic in topics" :key="topic.id" class="topic-item" @click="goTopic(topic.id)">
              <div class="topic-main-col">
                <div class="title-row">
                  <span v-if="topic.isTop" class="tag tag-top">置顶</span>
                  <span v-if="topic.status === 3" class="tag tag-closed">关闭</span>
                  <span class="topic-title ellipsis-1">{{ topic.title }}</span>
                </div>
                <div class="meta-row">
                  <UserBadge :user-id="topic.authorId" />
                  <span class="meta-sep">·</span>
                  <span class="meta-time">{{ formatRelativeTime(topic.lastReplyAt ?? topic.createdAt) }}</span>
                  <template v-if="!boardId && boardNameMap.get(topic.boardId)">
                    <span class="meta-sep">·</span>
                    <span class="meta-board">{{ boardNameMap.get(topic.boardId) }}</span>
                  </template>
                </div>
              </div>
              <div class="topic-stats">
                <div class="stat">
                  <span class="stat-num">{{ topic.replyCount }}</span>
                  <span class="stat-label">回复</span>
                </div>
                <div class="stat">
                  <span class="stat-num">{{ topic.viewCount }}</span>
                  <span class="stat-label">查看</span>
                </div>
              </div>
            </li>
          </ul>
          <div class="topic-pagination">
            <Pagination :total="total" :page-index="pageIndex" :page-size="PAGE_SIZE" @change="handlePageChange" />
          </div>
        </template>
      </main>
    </div>
  </PageContainer>
</template>

<style scoped>
.forum-head {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 16px;
}

.page-title {
  margin: 0;
  font-size: 22px;
  color: #18191c;
}

.head-search {
  display: flex;
  align-items: center;
  width: 280px;
  height: 34px;
  margin-left: auto;
  padding-right: 3px;
  background: #fff;
  border: 1px solid var(--el-border-color);
  border-radius: 8px;
  overflow: hidden;
}

.head-search input {
  flex: 1;
  min-width: 0;
  height: 100%;
  padding: 0 12px;
  border: none;
  outline: none;
  background: transparent;
  font-size: 13px;
  color: var(--el-text-color-primary);
}

.head-search input::placeholder {
  color: var(--el-text-color-placeholder);
}

.search-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border: none;
  border-radius: 50%;
  background: var(--el-color-primary);
  cursor: pointer;
  flex-shrink: 0;
}

.search-btn:hover {
  background: var(--el-color-primary-dark-2);
}

.new-btn {
  padding: 7px 20px;
  border: none;
  border-radius: 999px;
  background: var(--el-color-primary);
  color: #fff;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  flex-shrink: 0;
}

.new-btn:hover {
  background: var(--el-color-primary-dark-2);
}

.forum-card {
  display: flex;
  min-height: 480px;
  background: #fff;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 10px;
  overflow: hidden;
}

.board-side {
  display: flex;
  flex-direction: column;
  gap: 2px;
  width: 200px;
  flex-shrink: 0;
  padding: 14px 10px;
  border-right: 1px solid var(--el-border-color-lighter);
  background: var(--el-fill-color-lighter);
  align-self: flex-start;
}

.board-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 9px 12px;
  border: none;
  background: transparent;
  border-radius: 8px;
  font-size: 14px;
  color: #61666d;
  text-align: left;
  cursor: pointer;
}

.board-item:hover {
  background: var(--el-fill-color);
}

.board-item.active {
  background: #fff;
  color: var(--el-color-primary);
  font-weight: 600;
}

.board-desc {
  font-size: 11px;
  font-weight: 400;
  color: #9499a0;
}

.topic-main {
  flex: 1;
  min-width: 0;
  padding: 8px 20px;
}

.topic-list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.topic-item {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 14px 0;
  border-bottom: 1px solid var(--el-border-color-lighter);
  cursor: pointer;
}

.topic-item:last-child {
  border-bottom: none;
}

.topic-item:hover .topic-title {
  color: var(--el-color-primary);
}

.topic-main-col {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.title-row {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.tag {
  flex-shrink: 0;
  padding: 1px 6px;
  border-radius: 4px;
  font-size: 11px;
  line-height: 18px;
}

.tag-top {
  background: var(--el-color-primary);
  color: #fff;
}

.tag-closed {
  background: var(--el-fill-color);
  color: #9499a0;
}

.topic-title {
  font-size: 15px;
  font-weight: 600;
  color: #18191c;
}

.meta-row {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: #9499a0;
}

.meta-sep {
  color: #c9ccd0;
}

.meta-board {
  color: #61666d;
}

.topic-stats {
  display: flex;
  gap: 20px;
  flex-shrink: 0;
}

.stat {
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 36px;
}

.stat-num {
  font-size: 15px;
  font-weight: 600;
  color: #18191c;
}

.stat-label {
  font-size: 11px;
  color: #9499a0;
}

.topic-pagination {
  padding-bottom: 12px;
}

@media (max-width: 760px) {
  .board-side {
    display: none;
  }

  .head-search {
    width: 180px;
  }
}
</style>
