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
import { getBoardTree, getTopics } from '@/api/modules/forum';
import { createRoom, getRooms } from '@/api/modules/chat';
import { formatRelativeTime } from '@/utils/format';
import { useAuthStore } from '@/stores/auth';
import type { ChatRoomDto } from '@/types/chat';
import type { ForumBoardDto, ForumBoardTreeDto, ForumTopicDto } from '@/types/forum';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();

const PAGE_SIZE = 20;

const boardTree = ref<ForumBoardTreeDto[]>([]);
const topics = ref<ForumTopicDto[]>([]);
const total = ref(0);
const pageIndex = ref(1);
const keywordInput = ref('');
const keyword = ref('');
const loading = ref(false);
const loadFailed = ref(false);
const boardRoom = ref<ChatRoomDto | null>(null);
const boardRoomChecked = ref(false);

const boardId = computed(() => (typeof route.params.boardId === 'string' ? route.params.boardId : ''));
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
const currentBoard = computed(() => flatBoards.value.find((b) => b.id === boardId.value));
const boardNameMap = computed(() => new Map(flatBoards.value.map((b) => [b.id, b.name])));

async function loadBoards() {
  // 失败提示由 http 拦截器统一弹出，侧栏不阻塞主题列表
  try {
    boardTree.value = await getBoardTree();
  } catch {
    boardTree.value = [];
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
  loadBoardRoom();
});

onMounted(() => {
  loadBoards();
  loadTopics();
  loadBoardRoom();
});

// ---- 版块聊天室（bizType=forum_board + bizId=版块 ID）----
async function loadBoardRoom() {
  boardRoomChecked.value = false;
  boardRoom.value = null;
  if (!boardId.value) return;
  try {
    const page = await getRooms({ pageIndex: 1, pageSize: 1, bizType: 'forum_board', bizId: boardId.value });
    boardRoom.value = page.items[0] ?? null;
  } catch {
    boardRoom.value = null;
  } finally {
    boardRoomChecked.value = true;
  }
}

function enterBoardRoom() {
  if (!boardRoom.value) return;
  router.push({ path: '/chat', query: { session: boardRoom.value.id } });
}

async function createBoardRoom() {
  if (!auth.isLogin) {
    ElMessage.warning('请先登录');
    router.push({ path: '/login', query: { redirect: route.fullPath } });
    return;
  }
  if (!currentBoard.value) return;
  const board = currentBoard.value;
  const id = await createRoom({
    name: `${board.name} 聊天室`,
    description: board.description,
    isPublic: true,
    bizType: 'forum_board',
    bizId: board.id,
  });
  ElMessage.success('版块聊天室已创建');
  router.push({ path: '/chat', query: { session: id } });
}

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
      <template v-if="boardId && boardRoomChecked">
        <button v-if="boardRoom" type="button" class="room-btn" @click="enterBoardRoom">
          <span class="room-dot" />
          版块聊天室 · {{ boardRoom.onlineCount }} 在线
        </button>
        <button v-else type="button" class="room-btn ghost" @click="createBoardRoom">创建版块聊天室</button>
      </template>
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
        <template v-for="parent in boardTree" :key="parent.id">
          <button
            type="button"
            class="board-item"
            :class="{ active: parent.id === boardId }"
            @click="goBoard(parent.id)"
          >
            <span class="board-name">{{ parent.name }}</span>
            <span v-if="parent.description" class="board-desc ellipsis-1">{{ parent.description }}</span>
          </button>
          <button
            v-for="child in parent.children"
            :key="child.id"
            type="button"
            class="board-item child"
            :class="{ active: child.id === boardId }"
            @click="goBoard(child.id)"
          >
            <span class="board-name">{{ child.name }}</span>
            <span v-if="child.description" class="board-desc ellipsis-1">{{ child.description }}</span>
          </button>
        </template>
      </aside>

      <main class="topic-main">
        <StateLoading v-if="loading" :rows="8" />
        <StateError v-else-if="loadFailed" @retry="loadTopics" />
        <template v-else>
          <StateEmpty v-if="!topics.length" :description="boardId ? '该版块暂无主题，来发第一帖' : '暂无主题，来发第一帖'" />
          <ul v-else class="topic-list">
            <li
              v-for="topic in topics"
              :key="topic.id"
              class="topic-item"
              role="button"
              tabindex="0"
              @click="goTopic(topic.id)"
              @keydown.enter="goTopic(topic.id)"
            >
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
  color: var(--text-primary);
}

.head-search {
  display: flex;
  align-items: center;
  width: 280px;
  height: 34px;
  margin-left: auto;
  padding-right: 3px;
  background: var(--bg-card);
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

.room-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 14px;
  border: 1px solid var(--el-color-primary-light-5);
  border-radius: 999px;
  background: var(--el-color-primary-light-9);
  color: var(--el-color-primary);
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  flex-shrink: 0;
}

.room-btn:hover {
  background: var(--el-color-primary-light-7);
}

.room-btn.ghost {
  background: transparent;
  border-style: dashed;
}

.room-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--el-color-success);
}

.board-item.child {
  padding-left: 26px;
  font-size: 13px;
}

.forum-card {
  display: flex;
  min-height: 480px;
  background: var(--bg-card);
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
  color: var(--text-regular);
  text-align: left;
  cursor: pointer;
}

.board-item:hover {
  background: var(--el-fill-color);
}

.board-item.active {
  background: var(--bg-card);
  color: var(--el-color-primary);
  font-weight: 600;
}

.board-desc {
  font-size: 11px;
  font-weight: 400;
  color: var(--text-secondary);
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
  padding: 14px 10px;
  border-bottom: 1px solid var(--el-border-color-lighter);
  border-radius: 6px;
  cursor: pointer;
  outline: none;
  transition: background-color 0.15s ease;
}

.topic-item:focus-visible {
  background-color: var(--el-fill-color-light);
}

.topic-item:last-child {
  border-bottom: none;
}

.topic-item:hover .topic-title,
.topic-item:focus-visible .topic-title {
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
  color: var(--text-secondary);
}

.topic-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-primary);
}

.meta-row {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--text-secondary);
}

.meta-sep {
  color: var(--text-placeholder);
}

.meta-board {
  color: var(--text-regular);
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
  color: var(--text-primary);
}

.stat-label {
  font-size: 11px;
  color: var(--text-secondary);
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
