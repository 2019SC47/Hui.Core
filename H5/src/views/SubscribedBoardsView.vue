<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { showToast } from 'vant';

import * as forumApi from '@/api/modules/forum';
import StateBlock from '@/components/StateBlock.vue';
import { useNavBack } from '@/composables/useNavBack';
import type { ForumBoardDto } from '@/types/forum';
import { formatTime } from '@/utils/format';

const router = useRouter();
const goBack = useNavBack();

/** Core 的 boards/subscribed 整表下发（无分页契约），据实整表渲染 */
const boards = ref<ForumBoardDto[]>([]);
const loading = ref(true);
const error = ref(false);
/** 取消订阅是整行写操作，连点会对同一版块重复提交 */
const busyId = ref('');

async function load() {
  loading.value = true;
  error.value = false;
  try {
    boards.value = await forumApi.getSubscribedBoards();
  } catch {
    error.value = true;
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function openBoard(board: ForumBoardDto) {
  void router.push({ name: 'forum', query: { board: board.id } });
}

async function unsubscribe(board: ForumBoardDto) {
  if (busyId.value) {
    return;
  }
  busyId.value = board.id;
  try {
    await forumApi.unsubscribeBoard(board.id);
    boards.value = boards.value.filter((item) => item.id !== board.id);
    showToast(`已取消订阅“${board.name}”`);
  } catch {
    // 失败提示由 http 拦截器统一 toast，行保留在原地供重试
  } finally {
    busyId.value = '';
  }
}
</script>

<template>
  <div class="subscribed-page">
    <van-nav-bar title="我的订阅版块" left-arrow fixed placeholder @click-left="goBack" />

    <main class="subscribed-body">
      <StateBlock
        :loading="loading"
        :error="error"
        :empty="!loading && !error && boards.length === 0"
        empty-text="还没有订阅版块，去论坛选一个感兴趣的吧"
        @retry="load"
      >
        <div class="subscribed-list">
          <div v-for="board in boards" :key="board.id" class="subscribed-row">
            <div class="subscribed-main" @click="openBoard(board)">
              <div class="subscribed-title">
                {{ board.name }}
                <span v-if="board.todayPostCount" class="chip chip--accent subscribed-today">
                  今日 {{ board.todayPostCount }}
                </span>
              </div>
              <p class="subscribed-desc">{{ board.description || '暂无版块简介' }}</p>
              <p class="subscribed-meta">
                <span class="num">{{ board.topicCount }}</span> 主题 ·
                <span class="num">{{ board.replyCount }}</span> 回复
                <template v-if="board.lastReplyAt"> · 最近回复 {{ formatTime(board.lastReplyAt) }}</template>
              </p>
            </div>
            <div class="subscribed-ops">
              <button type="button" class="subscribed-enter" @click="openBoard(board)">进入</button>
              <button type="button" class="subscribed-cancel" :disabled="busyId === board.id" @click="unsubscribe(board)">取消订阅</button>
            </div>
          </div>
        </div>
      </StateBlock>
    </main>
  </div>
</template>

<style scoped>
.subscribed-page {
  min-height: 100%;
  padding-bottom: var(--h5-page-bottom);
  background: var(--h5-bg);
}

.subscribed-body {
  padding: var(--h5-gap-md) var(--h5-gap-lg) 0;
}

.subscribed-list {
  overflow: hidden;
  border: 1px solid var(--h5-border);
  border-radius: var(--h5-radius-card);
  background: var(--h5-card);
}

.subscribed-row {
  padding: var(--h5-gap-md);
  border-bottom: 1px solid var(--h5-hairline);
}

.subscribed-row:last-child {
  border-bottom: 0;
}

.subscribed-title {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-sm);
  font-size: 16px;
  line-height: 24px;
}

.subscribed-today {
  flex: none;
}

.subscribed-desc {
  overflow: hidden;
  margin: var(--h5-gap-xs) 0 0;
  color: var(--h5-text-secondary);
  font-size: 13px;
  line-height: 20px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.subscribed-meta {
  margin: var(--h5-gap-xs) 0 0;
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.subscribed-ops {
  display: flex;
  justify-content: flex-end;
  gap: var(--h5-gap-sm);
  margin-top: var(--h5-gap-sm);
}

.subscribed-enter,
.subscribed-cancel {
  padding: 5px 14px;
  border-radius: var(--h5-radius-pill);
  font-size: 12px;
  line-height: 18px;
}

.subscribed-enter {
  border: 0;
  background: var(--h5-primary);
  color: var(--h5-on-cover);
}

.subscribed-enter:active {
  opacity: 0.85;
}

.subscribed-cancel {
  border: 1px solid var(--h5-border);
  background: transparent;
  color: var(--h5-text-secondary);
}

.subscribed-cancel:active {
  background: var(--h5-fill);
}

.subscribed-cancel[disabled] {
  opacity: 0.5;
}
</style>
